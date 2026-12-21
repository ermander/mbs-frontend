'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ProfitTrackerPageShell } from '@/components/profit-tracker/profit-tracker-page-shell'
import { useAccountInfo } from '@/components/profit-tracker/giocate-rapide/use-account-info'
import { GSelect, GTextField } from '@/components/profit-tracker/giocate-in-corso/giocate-ds'
import { DS_PANEL } from '@/components/profit-tracker/tracker-ds'
import { dsButtonClass } from '@/components/landing/ds-primitives'
import { OmDropdown, type OmOption } from '@/components/strumenti/scanner-v2/om-ds'
import { cn } from '@/lib/utils'
import { useProfitTrackerStore } from '@/stores/profit-tracker-store'
import { getActivityFeed, getActivityFeedSummary } from '@/services/api/profit-tracker-client'
import { getErrorMessage } from '@/lib/error-utils'
import { NATURA_BADGE_CLASS } from '@/lib/profit-tracker/movement-categories'
import type {
  AccountMovementStato,
  ActivityFeedEntry,
  ActivityFeedSource,
  ActivityFeedSummary,
} from '@/types/profit-tracker'

function formatCurrency(value: number): string {
  return value.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })
}

const SOURCE_LABELS: Record<ActivityFeedSource, string> = {
  bet_settlement: 'Scommessa',
  quick_bet: 'Giocata rapida',
  deposito: 'Deposito',
  prelievo: 'Prelievo',
  riconciliazione: 'Riconciliazione',
  ricarica: 'Ricarica',
  spesa: 'Spesa',
  trasferimento: 'Trasferimento',
}

const SOURCE_COLORS: Record<ActivityFeedSource, string> = {
  bet_settlement: 'bg-sky-500/10 text-sky-400 border border-sky-500/20',
  quick_bet: 'bg-violet-500/10 text-violet-400 border border-violet-500/20',
  deposito: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20',
  prelievo: 'bg-destructive/15 text-destructive border border-border',
  riconciliazione: 'bg-amber-500/15 text-amber-400 border border-amber-500/20',
  ricarica: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20',
  spesa: 'bg-destructive/15 text-destructive border border-border',
  trasferimento: 'bg-muted text-muted-foreground border border-border',
}

const STATO_OPTIONS: { value: AccountMovementStato | ''; label: string }[] = [
  { value: '', label: 'Tutti' },
  { value: 'in_attesa', label: 'In attesa' },
  { value: 'pagato', label: 'Pagato' },
]

const FILTER_OPTIONS: { value: ActivityFeedSource | ''; label: string }[] = [
  { value: '', label: 'Tutte' },
  { value: 'bet_settlement', label: 'Scommessa' },
  { value: 'quick_bet', label: 'Giocata rapida' },
  { value: 'deposito', label: 'Deposito' },
  { value: 'prelievo', label: 'Prelievo' },
  { value: 'riconciliazione', label: 'Riconciliazione' },
  { value: 'ricarica', label: 'Ricarica' },
  { value: 'spesa', label: 'Spesa' },
  { value: 'trasferimento', label: 'Trasferimento' },
]

// §14.109: stato dei prelievi (gli altri movimenti non ne hanno).
function StatoBadge({ stato }: { stato: AccountMovementStato | null | undefined }) {
  if (!stato) return null
  return stato === 'in_attesa' ? (
    <span className="inline-block rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-400">
      In attesa
    </span>
  ) : (
    <span className="inline-block rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      Pagato
    </span>
  )
}

// §14.111: la categoria di una ricarica/spesa. Le righe precedenti alla 0010 non ne hanno e
// restano mute: lo storico vecchio va ignorato (§14.113), non classificato.
function CategoriaBadge({ entry }: { entry: ActivityFeedEntry }) {
  if (entry.source !== 'ricarica' && entry.source !== 'spesa') return null
  if (!entry.categoriaNome || !entry.natura) return null
  return (
    <span
      className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${NATURA_BADGE_CLASS[entry.natura]}`}
    >
      {entry.categoriaNome}
    </span>
  )
}

function formatBetDescription(entry: ActivityFeedEntry): string {
  const parts: string[] = []
  if (entry.eventoNome) parts.push(entry.eventoNome)
  if (entry.competizione) parts.push(entry.competizione)
  if (entry.mercato) parts.push(entry.mercato)
  if (entry.metodo) parts.push(`(${entry.metodo})`)
  return parts.join(' · ')
}

export { StoricoMovimentiPage as StoricoMovimentiContent }
export default function StoricoMovimentiPage() {
  const allAccounts = useProfitTrackerStore((s) => s.allAccounts)
  const wallets = useProfitTrackerStore((s) => s.wallets)
  const holders = useProfitTrackerStore((s) => s.allHolders)
  const fetchAllAccounts = useProfitTrackerStore((s) => s.fetchAllAccounts)
  const fetchWallets = useProfitTrackerStore((s) => s.fetchWallets)
  const markAccountMovementPaid = useProfitTrackerStore((s) => s.markAccountMovementPaid)
  const movementCategories = useProfitTrackerStore((s) => s.movementCategories)
  const fetchMovementCategories = useProfitTrackerStore((s) => s.fetchMovementCategories)

  const [items, setItems] = useState<ActivityFeedEntry[]>([])
  const [payingId, setPayingId] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [summary, setSummary] = useState<ActivityFeedSummary | null>(null)
  const limit = 25

  // Filters
  const [sourceFilter, setSourceFilter] = useState<ActivityFeedSource | ''>('')
  const [statoFilter, setStatoFilter] = useState<AccountMovementStato | ''>('')
  const [accountFilter, setAccountFilter] = useState('')
  const [walletFilter, setWalletFilter] = useState('')
  const [categoriaFilter, setCategoriaFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const { accountOptions } = useAccountInfo()
  // Più collaboratori hanno lo stesso metodo (PayPal…): la voce dice anche di chi è il wallet.
  const walletOptions = useMemo<OmOption[]>(
    () =>
      wallets
        .map((w) => {
          const holder = holders.find((h) => h.id === w.holderId)
          return { value: w.id, label: holder ? `${w.nome} · ${holder.nome}` : w.nome }
        })
        .sort((a, b) => a.label.localeCompare(b.label, 'it')),
    [wallets, holders],
  )

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Tutte' },
      ...movementCategories.map((c) => ({ value: c.slug, label: c.nome })),
    ],
    [movementCategories],
  )

  const resolveAccountName = useCallback(
    (accountId: string | null) => {
      if (!accountId) return '—'
      const account = allAccounts.find((a) => a.id === accountId)
      return account?.nome ?? '—'
    },
    [allAccounts],
  )

  const resolveWalletName = useCallback(
    (walletId: string | null) => {
      if (!walletId) return '—'
      const wallet = wallets.find((w) => w.id === walletId)
      return wallet?.nome ?? '—'
    },
    [wallets],
  )

  const sharedFilters = useMemo(
    () => ({
      source: sourceFilter || undefined,
      stato: statoFilter || undefined,
      accountId: accountFilter || undefined,
      walletId: walletFilter || undefined,
      categoria: categoriaFilter || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    }),
    [sourceFilter, statoFilter, accountFilter, walletFilter, categoriaFilter, fromDate, toDate],
  )

  // I movimenti in mano sono «per» certi filtri: finché non sono quelli correnti si sta
  // caricando; le ricariche esplicite (pagina, prelievo pagato) alzano reloading. Lo stato
  // cambia solo nei callback della promise (react-hooks/set-state-in-effect).
  const [loadedFilters, setLoadedFilters] = useState<typeof sharedFilters | null>(null)
  const [reloading, setReloading] = useState(false)
  const loading = reloading || loadedFilters !== sharedFilters

  const fetchPage = useCallback(
    (pageNum: number) =>
      Promise.all([
        getActivityFeed({
          page: pageNum,
          limit,
          ...sharedFilters,
        }),
        getActivityFeedSummary(sharedFilters),
      ]).then(([feedResult, summaryResult]) => {
        setItems(feedResult.items)
        setTotal(feedResult.total)
        setPage(feedResult.page)
        setSummary(summaryResult)
      }),
    [sharedFilters],
  )

  const loadData = useCallback(
    async (pageNum: number) => {
      setReloading(true)
      try {
        await fetchPage(pageNum)
      } catch {
        // Silent fail, empty state shown
      } finally {
        setReloading(false)
      }
    },
    [fetchPage],
  )

  // §14.109: un prelievo in attesa si segna pagato anche da qui; poi si ricarica la pagina corrente.
  const handlePay = async (entry: ActivityFeedEntry) => {
    setPayingId(entry.id)
    try {
      await markAccountMovementPaid(entry.id)
      toast.success('Prelievo pagato: wallet accreditato')
      await loadData(page)
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Impossibile segnare il prelievo come pagato.')
    } finally {
      setPayingId(null)
    }
  }

  useEffect(() => {
    void fetchAllAccounts()
    void fetchWallets()
    void fetchMovementCategories()
  }, [fetchAllAccounts, fetchWallets, fetchMovementCategories])

  useEffect(() => {
    let cancelled = false
    fetchPage(1)
      .catch(() => {
        // Silent fail, empty state shown
      })
      .finally(() => {
        if (!cancelled) setLoadedFilters(sharedFilters)
      })
    return () => {
      cancelled = true
    }
  }, [fetchPage, sharedFilters])

  const totalPages = Math.max(1, Math.ceil(total / limit))

  const handleFilter = () => {
    void loadData(1)
  }

  const resolveReference = (entry: ActivityFeedEntry) => {
    if (entry.accountId) return resolveAccountName(entry.accountId)
    if (entry.walletId) return resolveWalletName(entry.walletId)
    return '—'
  }

  const getDescription = (entry: ActivityFeedEntry): string => {
    if (entry.source === 'bet_settlement' && entry.eventoNome) {
      return formatBetDescription(entry)
    }
    return entry.descrizione ?? '—'
  }

  return (
    <ProfitTrackerPageShell
      sectionTitle="Storico movimenti"
      sectionDescription="Tutte le transazioni finanziarie: scommesse, giocate rapide, depositi, prelievi e altro."
    >
      {/* Filtri: gli stessi campi del design delle altre pagine del Tracker; conto e wallet sono il
          menu con la ricerca (OmDropdown), come in Giocate rapide e Report. */}
      <div
        className={cn(
          DS_PANEL,
          'grid grid-cols-1 items-end gap-4 px-6 py-5 sm:grid-cols-2 lg:grid-cols-4',
        )}
      >
        <GSelect
          id="storico-filtro-tipo"
          label="Tipo"
          size="sm"
          options={FILTER_OPTIONS}
          value={sourceFilter}
          onChange={(v) => setSourceFilter(v as ActivityFeedSource | '')}
        />
        <GSelect
          id="storico-filtro-stato"
          label="Stato prelievo"
          size="sm"
          options={STATO_OPTIONS}
          value={statoFilter}
          onChange={(v) => setStatoFilter(v as AccountMovementStato | '')}
        />
        <OmDropdown
          id="storico-filtro-conto"
          className="gap-1"
          label="Conto"
          allLabel="Tutti i conti"
          single
          size="sm"
          panelWidth={300}
          emptyText="Nessun conto con questo nome."
          options={accountOptions}
          selected={accountFilter ? [accountFilter] : []}
          onChange={(next) => setAccountFilter(next[0] ?? '')}
        />
        <OmDropdown
          id="storico-filtro-wallet"
          className="gap-1"
          label="Wallet"
          allLabel="Tutti i wallet"
          single
          size="sm"
          panelWidth={300}
          emptyText="Nessun wallet con questo nome."
          options={walletOptions}
          selected={walletFilter ? [walletFilter] : []}
          onChange={(next) => setWalletFilter(next[0] ?? '')}
        />
        <GSelect
          id="storico-filtro-categoria"
          label="Categoria"
          size="sm"
          options={categoryOptions}
          value={categoriaFilter}
          onChange={setCategoriaFilter}
        />
        <GTextField
          id="storico-filtro-da"
          label="Da"
          size="sm"
          type="date"
          value={fromDate}
          onChange={setFromDate}
        />
        <GTextField
          id="storico-filtro-a"
          label="A"
          size="sm"
          type="date"
          value={toDate}
          onChange={setToDate}
        />
        <button type="button" className={dsButtonClass('primary', 'sm')} onClick={handleFilter}>
          Filtra
        </button>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card/70 p-4 shadow-xs">
            <p className="font-mono text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
              Totale entrate
            </p>
            <p className="mt-2 font-mono text-xl font-semibold text-emerald-400">
              {formatCurrency(summary.totaleEntrate)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/70 p-4 shadow-xs">
            <p className="font-mono text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
              Totale uscite
            </p>
            <p className="mt-2 font-mono text-xl font-semibold text-destructive">
              {formatCurrency(summary.totaleUscite)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/70 p-4 shadow-xs">
            <p className="font-mono text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
              Saldo netto
            </p>
            <p
              className={`mt-2 font-mono text-xl font-semibold ${summary.saldoNetto >= 0 ? 'text-emerald-400' : 'text-destructive'}`}
            >
              {formatCurrency(summary.saldoNetto)}
            </p>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && <p className="text-sm text-muted-foreground">Caricamento movimenti...</p>}

      {/* Mobile cards */}
      <div className="space-y-3 block sm:hidden">
        {items.map((entry) => (
          <div
            key={`${entry.source}-${entry.id}`}
            className="rounded-xl border border-border bg-card/70 p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${SOURCE_COLORS[entry.source]}`}
              >
                {SOURCE_LABELS[entry.source]}
              </span>
              <span className="text-xs text-muted-foreground">
                {new Date(entry.data).toLocaleDateString('it-IT')}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{resolveReference(entry)}</span>
              <span
                className={`text-sm font-semibold ${
                  entry.importo >= 0 ? 'text-emerald-400' : 'text-destructive'
                }`}
              >
                {formatCurrency(entry.importo)}
              </span>
            </div>
            {getDescription(entry) !== '—' && (
              <p className="mt-1 text-xs text-muted-foreground">{getDescription(entry)}</p>
            )}
            {entry.categoriaNome ? (
              <div className="mt-2">
                <CategoriaBadge entry={entry} />
              </div>
            ) : null}
            {entry.source === 'prelievo' && (
              <div className="mt-2 flex items-center justify-between">
                <StatoBadge stato={entry.stato} />
                {entry.stato === 'in_attesa' && (
                  <button
                    type="button"
                    className="rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40"
                    disabled={payingId === entry.id}
                    onClick={() => void handlePay(entry)}
                  >
                    Segna pagato
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {!loading && items.length === 0 && (
          <div className="rounded-xl border border-border bg-card/70 p-6 text-center text-sm text-muted-foreground shadow-xs">
            Nessun movimento trovato.
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-card/70 shadow-xs sm:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 bg-muted/40 font-mono text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
              <th className="px-3 py-2 text-left">Data</th>
              <th className="px-3 py-2 text-left">Tipo</th>
              <th className="px-3 py-2 text-left">Conto / Wallet</th>
              <th className="px-3 py-2 text-left">Descrizione</th>
              <th className="px-3 py-2 text-left">Categoria</th>
              <th className="px-3 py-2 text-right">Importo</th>
              <th className="px-3 py-2 text-left">Stato</th>
            </tr>
          </thead>
          <tbody>
            {items.map((entry) => (
              <tr
                key={`${entry.source}-${entry.id}`}
                className="border-b border-border/40 transition-colors last:border-b-0 hover:bg-accent"
              >
                <td className="px-3 py-2 text-xs whitespace-nowrap text-muted-foreground">
                  {new Date(entry.data).toLocaleDateString('it-IT', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${SOURCE_COLORS[entry.source]}`}
                  >
                    {SOURCE_LABELS[entry.source]}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs text-foreground">{resolveReference(entry)}</td>
                <td className="max-w-[200px] truncate px-3 py-2 text-xs text-muted-foreground">
                  {getDescription(entry)}
                </td>
                <td className="px-3 py-2">
                  <CategoriaBadge entry={entry} />
                </td>
                <td className="px-3 py-2 text-right font-mono whitespace-nowrap">
                  <span
                    className={`text-sm font-medium ${
                      entry.importo >= 0 ? 'text-emerald-400' : 'text-destructive'
                    }`}
                  >
                    {formatCurrency(entry.importo)}
                  </span>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {entry.source === 'prelievo' && (
                    <div className="flex items-center gap-2">
                      <StatoBadge stato={entry.stato} />
                      {entry.stato === 'in_attesa' && (
                        <button
                          type="button"
                          className="rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40"
                          disabled={payingId === entry.id}
                          onClick={() => void handlePay(entry)}
                        >
                          Segna pagato
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 && (
              <tr>
                <td className="px-3 py-6 text-center text-xs text-muted-foreground" colSpan={7}>
                  Nessun movimento trovato.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {(page - 1) * limit + 1}–{Math.min(page * limit, total)} di {total} movimenti
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
              disabled={page <= 1}
              onClick={() => void loadData(page - 1)}
            >
              Precedente
            </button>
            <span className="flex items-center text-xs text-muted-foreground">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
              disabled={page >= totalPages}
              onClick={() => void loadData(page + 1)}
            >
              Successiva
            </button>
          </div>
        </div>
      )}
    </ProfitTrackerPageShell>
  )
}
