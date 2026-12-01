'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'

import {
  BO_EMPTY_CELL,
  BO_ROW,
  BO_TABLE,
  BO_TABLE_WRAP,
  BO_TD,
  BO_TH,
  BO_THEAD_ROW,
  BO_TILE_GRID,
  BoChip,
  BoMuted,
  BoStatTile,
  boLink,
} from '@/components/backoffice/backoffice-ds'
import { DsBadge, type DsBadgeTone } from '@/components/landing/ds-data'
import { dsButtonClass } from '@/components/landing/ds-primitives'
import { GSelect, GTextField } from '@/components/profit-tracker/giocate-in-corso/giocate-ds'
import { DsAlert, DsPageHeader } from '@/components/profit-tracker/tracker-ds'
import { cn } from '@/lib/utils'
import { attachReviewQueueGroup, getUnmatchedMatches } from '@/services/api/odds-collection-client'
import type { UnmatchedGroup, UnmatchedReason, UnmatchedReport } from '@/types/odds-collection'

// §14.428 «Partite non abbinate»: le righe in attesa della coda di revisione con la partita ancora
// da giocare, una voce per partita (i bookmaker che elencano la stessa partita stanno insieme), con
// la partita del palinsesto che più probabilmente intendono e il motivo per cui il matcher non le
// ha unite. «Collega» vale per tutte le righe della voce, come il pulsante di riga della Review
// Queue. Niente «Rifiuta»: una riga rifiutata torna in attesa alla lettura dopo del bookmaker.

const DAY_OPTIONS = [1, 2, 3, 7, 14].map((d) => ({
  value: String(d),
  label: d === 1 ? 'Prossime 24 ore' : `Prossimi ${d} giorni`,
}))

const REASONS: Array<{ key: UnmatchedReason; label: string; tone: DsBadgeTone }> = [
  { key: 'time', label: 'Orario diverso', tone: 'warning' },
  { key: 'names', label: 'Nomi diversi', tone: 'info' },
  { key: 'no_fixture', label: 'Nessuna partita nel palinsesto', tone: 'loss' },
  { key: 'league', label: 'Campionato che non leggiamo', tone: 'neutral' },
]
const REASON_BY_KEY = Object.fromEntries(REASONS.map((r) => [r.key, r])) as Record<
  UnmatchedReason,
  (typeof REASONS)[number]
>
/** All'apertura i campionati che non leggiamo restano fuori: sono la maggior parte e non servono. */
const DEFAULT_REASONS: UnmatchedReason[] = ['time', 'names', 'no_fixture']

const num = (n: number) => n.toLocaleString('it-IT')
/** «1 riga collegata», «3 righe collegate». */
const rows = (n: number, what: string) => (n === 1 ? `1 riga ${what}a` : `${num(n)} righe ${what}e`)

function formatKickoff(iso: string): string {
  return new Date(iso).toLocaleString('it-IT', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** «26 h prima», «1 h 30 min dopo»: il palinsesto rispetto ai bookmaker. */
function shiftLabel(minutes: number): string {
  const abs = Math.abs(minutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  const span = h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`
  return `${span} ${minutes < 0 ? 'prima' : 'dopo'}`
}

function matchLabel(home: string | null, away: string | null): string {
  return `${home ?? '—'} - ${away ?? '—'}`
}

function reasonDetail(g: UnmatchedGroup): string {
  switch (g.reason) {
    case 'time': {
      const shift = g.timeDiffMinutes === null ? '' : `, ${shiftLabel(g.timeDiffMinutes)}`
      return g.beyondMatcherWindow
        ? `Stesse squadre, ma il palinsesto ha un altro calcio d'inizio${shift}. Oltre le 24 ore: anche collegandola, le quote arrivano solo quando api-sports corregge la data.`
        : `Stesse squadre, ma il palinsesto ha un altro calcio d'inizio${shift}. Collegandola il matcher impara i nomi, e di solito la ritrova entro le 24 ore.`
    }
    case 'names':
      return g.candidate?.inverted
        ? 'Stessa ora, ma i nomi non bastano al matcher e le squadre sono in ordine inverso.'
        : 'Stessa ora, ma i nomi delle squadre non bastano al matcher. Collegandola li impara.'
    case 'no_fixture':
      return 'Il campionato lo leggiamo, ma nel palinsesto api-sports non c’è una partita simile: manca la fixture, oppure i nomi sono troppo diversi.'
    case 'league':
      return `«${g.bookmakerCompetitionName ?? '—'}» non è mai stato abbinato a una competizione che leggiamo: di solito è giusto così.`
  }
}

function matchesSearch(g: UnmatchedGroup, q: string): boolean {
  if (!q) return true
  const hay = [
    g.homeName,
    g.awayName,
    g.competitionName,
    g.bookmakerCompetitionName,
    g.candidate?.homeName,
    g.candidate?.awayName,
    ...g.items.flatMap((it) => [it.bookmakerName, it.homeName, it.awayName]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return hay.includes(q)
}

type Notice = { tone: 'info' | 'loss' | 'warning'; text: string }

export default function UnmatchedMatchesPage() {
  const [days, setDays] = useState(7)
  const [reloadTick, setReloadTick] = useState(0)
  const [report, setReport] = useState<UnmatchedReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reasons, setReasons] = useState<UnmatchedReason[]>(DEFAULT_REASONS)
  const [search, setSearch] = useState('')
  const [attaching, setAttaching] = useState<Record<string, boolean>>({})
  const [manualOpen, setManualOpen] = useState<Record<string, boolean>>({})
  const [manualIds, setManualIds] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<Notice | null>(null)

  // Il caricamento è derivato dalla richiesta corrente (come nella Review Queue): lo stato cambia
  // solo nei callback della promise e una risposta arrivata tardi viene ignorata.
  const request = useMemo(() => ({ days, tick: reloadTick }), [days, reloadTick])
  const [loadedRequest, setLoadedRequest] = useState<typeof request | null>(null)
  const loading = loadedRequest !== request

  useEffect(() => {
    let cancelled = false
    getUnmatchedMatches(request.days)
      .then((data) => {
        if (cancelled) return
        setReport(data)
        setError(null)
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Errore nel caricamento delle partite')
      })
      .finally(() => {
        if (!cancelled) setLoadedRequest(request)
      })
    return () => {
      cancelled = true
    }
  }, [request])

  const reload = () => setReloadTick((t) => t + 1)

  const visible = useMemo(() => {
    if (!report) return []
    const q = search.trim().toLowerCase()
    return report.groups.filter((g) => reasons.includes(g.reason) && matchesSearch(g, q))
  }, [report, reasons, search])

  const toggleReason = (key: UnmatchedReason) =>
    setReasons((rs) => (rs.includes(key) ? rs.filter((r) => r !== key) : [...rs, key]))

  const handleAttach = async (g: UnmatchedGroup, eventId: string) => {
    setAttaching((s) => ({ ...s, [g.key]: true }))
    setNotice(null)
    try {
      const res = await attachReviewQueueGroup(
        g.items.map((it) => it.id),
        eventId,
      )
      const parts = [`${matchLabel(g.homeName, g.awayName)}: ${rows(res.attached, 'collegat')}`]
      if (res.skipped > 0)
        parts.push(
          `${rows(res.skipped, 'saltat')} (il bookmaker era già abbinato a quella partita)`,
        )
      if (res.failed.length > 0)
        parts.push(`${rows(res.failed.length, 'non riuscit')}: ${res.failed[0].error}`)
      setNotice({ tone: res.failed.length > 0 ? 'warning' : 'info', text: parts.join(' · ') })
      reload()
    } catch (err) {
      setNotice({
        tone: 'loss',
        text: err instanceof Error ? err.message : 'Errore nel collegamento',
      })
    } finally {
      setAttaching((s) => ({ ...s, [g.key]: false }))
    }
  }

  const t = report?.totals

  return (
    <>
      <DsPageHeader
        title="Partite non abbinate"
        description={
          <>
            Le partite ancora da giocare che almeno un bookmaker elenca e che il matcher non ha
            unito al palinsesto: una riga per partita, con la partita del palinsesto più probabile e
            il motivo. Senza abbinamento quelle quote non vengono salvate. La coda completa, riga
            per riga, è nella{' '}
            <Link href="/backoffice/review-queue" className={boLink}>
              Review Queue
            </Link>
            .
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <GSelect
              id="unmatched-days"
              ariaLabel="Finestra"
              size="sm"
              value={String(days)}
              onChange={(v) => setDays(Number(v))}
              options={DAY_OPTIONS}
              className="w-48"
            />
            <button type="button" onClick={reload} className={dsButtonClass('secondary', 'sm')}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
              Aggiorna
            </button>
          </div>
        }
      />

      <div className={BO_TILE_GRID}>
        <BoStatTile
          label="Partite"
          value={t ? num(t.groups) : '—'}
          hint={report ? `${num(report.rows)} righe dei bookmaker` : undefined}
        />
        <BoStatTile
          label="In campionati che leggiamo"
          value={t ? num(t.inReadLeagues) : '—'}
          hint="quelle da guardare"
        />
        <BoStatTile
          label="Partite senza bookmaker"
          value={t ? num(t.withoutBookmakers) : '—'}
          hint="nel palinsesto, ma nessun book abbinato"
          title="La partita del palinsesto proposta non ha ancora nessun bookmaker abbinato: l'Oddsmatcher non ha niente su di lei"
        />
        <BoStatTile
          label="Coda in attesa"
          value={report ? num(report.queue.pending) : '—'}
          hint={
            report
              ? `${num(report.queue.future)} da giocare · ${num(report.queue.played)} già giocate`
              : undefined
          }
        />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {REASONS.map((r) => (
            <BoChip
              key={r.key}
              pressed={reasons.includes(r.key)}
              onClick={() => toggleReason(r.key)}
            >
              {r.label}
              {t && <span className="ml-1 tabular-nums opacity-70">{num(t.byReason[r.key])}</span>}
            </BoChip>
          ))}
          <GTextField
            id="unmatched-search"
            ariaLabel="Cerca squadra, campionato o bookmaker"
            type="search"
            size="sm"
            placeholder="Cerca squadra, campionato, bookmaker"
            value={search}
            onChange={setSearch}
            className="w-72"
          />
        </div>
        {report?.truncated && (
          <DsAlert tone="warning">
            Lette solo le prime {num(report.rows)} righe della coda: restringi la finestra per
            vederle tutte.
          </DsAlert>
        )}
        {error && <DsAlert>{error}</DsAlert>}
        {notice && <DsAlert tone={notice.tone}>{notice.text}</DsAlert>}
      </div>

      <div className={BO_TABLE_WRAP}>
        <table className={BO_TABLE}>
          <thead>
            <tr className={BO_THEAD_ROW}>
              <th className={BO_TH}>Inizio</th>
              <th className={BO_TH}>Partita dei bookmaker</th>
              <th className={BO_TH}>Partita del palinsesto</th>
              <th className={BO_TH}>Motivo</th>
              <th className={BO_TH}>Azioni</th>
            </tr>
          </thead>
          <tbody>
            {loading && !report ? (
              <tr>
                <td colSpan={5} className={BO_EMPTY_CELL}>
                  Caricamento delle partite…
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={5} className={BO_EMPTY_CELL}>
                  {report && report.groups.length > 0
                    ? 'Nessuna partita con questi filtri.'
                    : 'Nessuna partita da abbinare in questa finestra.'}
                </td>
              </tr>
            ) : (
              visible.map((g) => {
                const c = g.candidate
                const busy = !!attaching[g.key]
                const manualId = (manualIds[g.key] ?? '').trim()
                return (
                  <tr key={g.key} className={cn(BO_ROW, 'align-top', loading && 'opacity-60')}>
                    <td className={cn(BO_TD, 'whitespace-nowrap text-ds-ink tabular-nums')}>
                      {formatKickoff(g.startTime)}
                    </td>
                    <td className={BO_TD}>
                      <div className="font-semibold text-ds-ink">
                        {matchLabel(g.homeName, g.awayName)}
                      </div>
                      <div className="ds-caption text-ds-ink-muted">
                        {g.competitionName ?? '—'}
                        {g.sportName ? ` · ${g.sportName}` : ''}
                      </div>
                      <ul className="space-y-0.5 mt-1.5">
                        {g.items.map((it) => (
                          <li key={it.id} className="text-xs text-ds-ink-muted">
                            <span className="font-semibold text-ds-ink">{it.bookmakerName}</span>{' '}
                            {matchLabel(it.homeName, it.awayName)}
                            {it.competitionName ? ` · ${it.competitionName}` : ''}
                            {it.startTime !== g.startTime
                              ? ` · ${formatKickoff(it.startTime)}`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className={BO_TD}>
                      {c ? (
                        <>
                          <div className="font-semibold text-ds-ink">
                            {matchLabel(c.homeName, c.awayName)}
                            {c.inverted && (
                              <DsBadge tone="warning" className="ml-2">
                                invertita
                              </DsBadge>
                            )}
                          </div>
                          <div className="ds-caption text-ds-ink-muted">
                            {c.competitionName}
                            {c.countryName ? ` · ${c.countryName}` : ''}
                          </div>
                          <div className="ds-caption text-ds-ink-muted tabular-nums">
                            {formatKickoff(c.startTime)}
                          </div>
                          <div className="mt-1">
                            {c.bookmakersMapped === 0 ? (
                              <DsBadge tone="loss">nessun bookmaker abbinato</DsBadge>
                            ) : (
                              <span className="text-xs text-ds-ink-muted">
                                {c.bookmakersMapped} book abbinati · {c.bookmakersWithOdds} con
                                quote
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <BoMuted className="text-xs">Nessuna proposta</BoMuted>
                      )}
                    </td>
                    <td className={cn(BO_TD, 'max-w-[320px]')}>
                      <DsBadge tone={REASON_BY_KEY[g.reason].tone}>
                        {REASON_BY_KEY[g.reason].label}
                      </DsBadge>
                      <p className="m-0 mt-1 text-xs text-ds-ink-muted">{reasonDetail(g)}</p>
                    </td>
                    <td className={BO_TD}>
                      <div className="flex min-w-[220px] flex-col gap-2">
                        <div className="flex flex-wrap gap-2">
                          {c && (
                            <button
                              type="button"
                              onClick={() => void handleAttach(g, c.eventId)}
                              disabled={busy}
                              title={`Collega le ${g.items.length} righe a ${matchLabel(c.homeName, c.awayName)}`}
                              className={cn(dsButtonClass('primary', 'sm'), 'disabled:opacity-60')}
                            >
                              {busy ? '…' : 'Collega'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setManualOpen((s) => ({ ...s, [g.key]: !s[g.key] }))}
                            aria-expanded={!!manualOpen[g.key]}
                            className={cn(boLink, 'text-xs')}
                          >
                            Altra partita…
                          </button>
                        </div>
                        {manualOpen[g.key] && (
                          <div className="flex gap-2">
                            <GTextField
                              id={`unmatched-event-${g.key}`}
                              ariaLabel="UUID della partita del palinsesto"
                              size="sm"
                              placeholder="UUID della partita"
                              value={manualIds[g.key] ?? ''}
                              onChange={(v) => setManualIds((s) => ({ ...s, [g.key]: v }))}
                              className="w-56"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAttach(g, manualId)}
                              disabled={busy || manualId.length === 0}
                              className={cn(
                                dsButtonClass('secondary', 'sm'),
                                'disabled:opacity-60',
                              )}
                            >
                              Collega
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {report && (
        <BoMuted className="text-xs">
          {num(visible.length)} di {num(report.groups.length)} partite · lette alle{' '}
          {new Date(report.generatedAt).toLocaleTimeString('it-IT', {
            hour: '2-digit',
            minute: '2-digit',
          })}
          . La proposta del palinsesto è una stima sui nomi e sull’orario: controllala prima di
          collegare.
        </BoMuted>
      )}
    </>
  )
}
