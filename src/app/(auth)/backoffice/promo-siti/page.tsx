'use client'

import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'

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
  BoPanel,
  BoStatTile,
  boLink,
} from '@/components/backoffice/backoffice-ds'
import { SitePromoDialog } from '@/components/backoffice/site-promo-dialog'
import { DsBadge } from '@/components/landing/ds-data'
import { dsButtonClass } from '@/components/landing/ds-primitives'
import { GSelect, GTextField } from '@/components/profit-tracker/giocate-in-corso/giocate-ds'
import { DsAlert, DsPageHeader } from '@/components/profit-tracker/tracker-ds'
import { formatEuro } from '@/lib/refund-zero'
import {
  DEFAULT_GROUPS,
  SITE_PROMO_GROUPS,
  TYPE_LABELS,
  agreementLabel,
  comparison,
  countGroups,
  filterPromos,
  groupOf,
  type SitePromoGroup,
} from '@/lib/site-promos'
import { cn } from '@/lib/utils'
import { getSitePromos } from '@/services/api/backoffice-site-promos-client'
import type { SitePromo, SitePromosPage } from '@/types/site-promos'

// §14.440 «Promo dai siti»: le promo che il worker trova ogni giorno sui siti di scommesse, con il
// tipo, il verdetto e la bozza della guida, accanto ai segnali della fonte che usiamo oggi. Solo
// lettura: da qui non si pubblica niente, le bozze le vede solo l'admin.

const GROUP_BY_KEY = Object.fromEntries(SITE_PROMO_GROUPS.map((g) => [g.key, g])) as Record<
  SitePromoGroup,
  (typeof SITE_PROMO_GROUPS)[number]
>

const num = (n: number) => n.toLocaleString('it-IT')

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Rome',
  })
}

function formatMoment(iso: string): string {
  return new Date(iso).toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Rome',
  })
}

function period(p: SitePromo): string {
  if (p.startsAt && p.endsAt) return `${formatDay(p.startsAt)} - ${formatDay(p.endsAt)}`
  if (p.endsAt) return `fino al ${formatDay(p.endsAt)}`
  if (p.startsAt) return `dal ${formatDay(p.startsAt)}`
  return '—'
}

function gainLabel(gain: number | null): string {
  if (gain === null) return '—'
  return `${gain > 0 ? '+' : ''}${formatEuro(gain)}`
}

function PromoRow({
  promo,
  source,
  onOpen,
}: {
  promo: SitePromo
  source: string
  onOpen: () => void
}) {
  const group = GROUP_BY_KEY[groupOf(promo)]
  const agreement = promo.agreement ? agreementLabel(promo.agreement, source) : null
  return (
    <tr className={cn(BO_ROW, 'align-top')}>
      <td className={BO_TD}>
        <button type="button" onClick={onOpen} className={cn(boLink, 'text-left')}>
          {promo.title}
        </button>
        <div className="ds-caption text-ds-ink-muted">
          {promo.siteName}
          {promo.type ? ` · ${TYPE_LABELS[promo.type]}` : ''}
          {promo.versions > 1 ? ` · termini cambiati ${promo.versions - 1}×` : ''}
        </div>
        {promo.readError && (
          <div className="ds-caption text-ds-loss">Ultima lettura fallita: {promo.readError}</div>
        )}
      </td>
      <td className={cn(BO_TD, 'whitespace-nowrap text-ds-ink-muted tabular-nums')}>
        {period(promo)}
      </td>
      <td className={BO_TD}>
        <div className="flex flex-wrap gap-1">
          <DsBadge tone={group.tone}>{group.label}</DsBadge>
          {promo.toCheck && (
            <DsBadge
              tone="warning"
              title="Il codice non ha ritrovato nei termini una frase da cui dipende il calcolo"
            >
              Frasi da controllare
            </DsBadge>
          )}
        </div>
      </td>
      <td
        className={cn(
          BO_TD,
          'text-right font-semibold whitespace-nowrap tabular-nums',
          promo.gain === null
            ? 'text-ds-ink-muted'
            : promo.gain > 0
              ? 'text-ds-profit'
              : 'text-ds-loss',
        )}
      >
        {gainLabel(promo.gain)}
      </td>
      <td className={BO_TD}>
        {agreement ? (
          <>
            <DsBadge tone={agreement.tone}>{agreement.label}</DsBadge>
            {promo.signals.map((s, i) => (
              <div key={i} className="ds-caption mt-1 text-ds-ink-muted">
                {s.value === null ? 'senza valore' : formatEuro(s.value)} · {formatDay(s.seenAt)}
              </div>
            ))}
          </>
        ) : (
          <BoMuted>—</BoMuted>
        )}
      </td>
      <td className={cn(BO_TD, 'whitespace-nowrap')}>
        <a
          href={promo.url}
          target="_blank"
          rel="noreferrer"
          className={cn(boLink, 'inline-flex items-center gap-1 text-sm')}
        >
          Termini <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </td>
    </tr>
  )
}

function SitesPanel({ page }: { page: SitePromosPage }) {
  const reports = Object.entries(page.state?.sites ?? {})
  if (!page.state || reports.length === 0) return null
  const name = (slug: string) => page.sites.find((s) => s.slug === slug)?.name ?? slug
  return (
    <BoPanel
      title="Ultima lettura dei siti"
      aside={
        page.state.finishedAt
          ? `finita ${formatMoment(page.state.finishedAt)}`
          : `iniziata ${formatMoment(page.state.startedAt)}, in corso`
      }
      flush
    >
      <div className="overflow-x-auto">
        <table className={BO_TABLE}>
          <thead>
            <tr className={BO_THEAD_ROW}>
              <th className={BO_TH}>Sito</th>
              <th className={cn(BO_TH, 'text-right')}>In elenco</th>
              <th className={cn(BO_TH, 'text-right')}>Nuove</th>
              <th className={cn(BO_TH, 'text-right')}>Testi nuovi o cambiati</th>
              <th className={cn(BO_TH, 'text-right')}>Pagine non lette</th>
              <th className={BO_TH}>Problema</th>
            </tr>
          </thead>
          <tbody>
            {reports.map(([slug, r]) => (
              <tr key={slug} className={BO_ROW}>
                <td className={cn(BO_TD, 'font-semibold text-ds-ink')}>{name(slug)}</td>
                <td className={cn(BO_TD, 'text-right tabular-nums')}>{num(r.listed)}</td>
                <td className={cn(BO_TD, 'text-right tabular-nums')}>{num(r.created)}</td>
                <td className={cn(BO_TD, 'text-right tabular-nums')}>{num(r.changed)}</td>
                <td
                  className={cn(
                    BO_TD,
                    'text-right tabular-nums',
                    r.errors > 0 && 'font-semibold text-ds-loss',
                  )}
                >
                  {num(r.errors)}
                </td>
                <td className={cn(BO_TD, 'text-ds-loss')}>{r.error ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BoPanel>
  )
}

function OnlySignalsPanel({ page }: { page: SitePromosPage }) {
  if (page.onlySignals.length === 0) return null
  return (
    <BoPanel
      title={`Solo ${page.signalSource}`}
      aside="segnali su siti che leggiamo, senza una nostra promo sulla stessa pagina"
      flush
    >
      <ul className="m-0 list-none p-0">
        {page.onlySignals.map((s, i) => (
          <li
            key={`${s.url}-${i}`}
            className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-ds-line px-5 py-3 text-sm first:border-t-0"
          >
            <span className="font-semibold text-ds-ink">{s.siteName}</span>
            <a href={s.url} target="_blank" rel="noreferrer" className={boLink}>
              {s.title ?? 'Senza titolo'}
            </a>
            <span className="text-ds-ink-muted tabular-nums">
              {s.value === null ? 'senza valore' : formatEuro(s.value)} · {formatDay(s.seenAt)}
            </span>
          </li>
        ))}
      </ul>
    </BoPanel>
  )
}

export default function SitePromosPageView() {
  const [reloadTick, setReloadTick] = useState(0)
  const [page, setPage] = useState<SitePromosPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadedTick, setLoadedTick] = useState<number | null>(null)
  const [groups, setGroups] = useState<SitePromoGroup[]>(DEFAULT_GROUPS)
  const [site, setSite] = useState('')
  const [type, setType] = useState('')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<number | null>(null)
  const loading = loadedTick !== reloadTick

  useEffect(() => {
    let cancelled = false
    getSitePromos()
      .then((data) => {
        if (cancelled) return
        setPage(data)
        setError(null)
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Errore nel caricamento delle promo')
      })
      .finally(() => {
        if (!cancelled) setLoadedTick(reloadTick)
      })
    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const counts = useMemo(() => (page ? countGroups(page.promos) : null), [page])
  const cmp = useMemo(() => (page ? comparison(page) : null), [page])
  const visible = useMemo(
    () => (page ? filterPromos(page.promos, { groups, site, type, search }) : []),
    [page, groups, site, type, search],
  )
  const siteOptions = useMemo(() => {
    const present = new Set(page?.promos.map((p) => p.site))
    return [
      { value: '', label: 'Tutti i siti' },
      ...(page?.sites ?? [])
        .filter((s) => present.has(s.slug))
        .map((s) => ({ value: s.slug, label: s.name })),
    ]
  }, [page])
  const typeOptions = useMemo(() => {
    const present = new Set(page?.promos.map((p) => p.type))
    return [
      { value: '', label: 'Tutti i tipi' },
      ...Object.entries(TYPE_LABELS)
        .filter(([key]) => present.has(key as keyof typeof TYPE_LABELS))
        .map(([value, label]) => ({ value, label })),
    ]
  }, [page])

  const toggle = (key: SitePromoGroup) =>
    setGroups((gs) => (gs.includes(key) ? gs.filter((g) => g !== key) : [...gs, key]))

  const source = page?.signalSource ?? ''

  return (
    <>
      <DsPageHeader
        title="Promo dai siti"
        description="Le promo che leggiamo ogni giorno dai siti di scommesse, con il calcolo e la bozza della guida. Sono solo bozze: gli utenti non le vedono."
        actions={
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className={dsButtonClass('secondary', 'sm')}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
            Aggiorna
          </button>
        }
      />

      {error && <DsAlert>{error}</DsAlert>}
      {page && !page.state && (
        <DsAlert tone="info">La lettura dei siti non è ancora partita.</DsAlert>
      )}
      {page?.state?.apiError && (
        <DsAlert tone="warning">
          Claude non risponde, le promo da leggere aspettano: {page.state.apiError}
        </DsAlert>
      )}

      <div className={BO_TILE_GRID}>
        <BoStatTile
          label="Promo trovate"
          value={page ? num(page.promos.length) : '—'}
          hint="viste negli ultimi 30 giorni"
        />
        <BoStatTile
          label="Convengono"
          value={counts ? num(counts.conviene) : '—'}
          hint={counts ? `${num(counts['da-guardare'])} da guardare` : undefined}
        />
        <BoStatTile
          label={source ? `Stesso verdetto di ${source}` : 'Stesso verdetto'}
          value={cmp ? `${num(cmp.same)} su ${num(cmp.decided)}` : '—'}
          hint={
            cmp ? `${num(cmp.held)} in sospeso · ${num(cmp.onlyTheirs)} che non abbiamo` : undefined
          }
          title="Fra le promo che la fonte segnala e su cui anche noi abbiamo un verdetto"
        />
        <BoStatTile
          label="Spesa di oggi"
          value={
            page
              ? `${page.spentToday.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
              : '—'
          }
          hint={page ? `${num(page.pending)} ancora da leggere` : undefined}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {SITE_PROMO_GROUPS.map((g) => (
          <BoChip key={g.key} pressed={groups.includes(g.key)} onClick={() => toggle(g.key)}>
            {g.label}
            {counts && <span className="ml-1 tabular-nums opacity-70">{num(counts[g.key])}</span>}
          </BoChip>
        ))}
        <GSelect
          id="site-promos-site"
          ariaLabel="Sito"
          size="sm"
          value={site}
          onChange={setSite}
          options={siteOptions}
          className="w-44"
        />
        <GSelect
          id="site-promos-type"
          ariaLabel="Tipo di promo"
          size="sm"
          value={type}
          onChange={setType}
          options={typeOptions}
          className="w-52"
        />
        <GTextField
          id="site-promos-search"
          ariaLabel="Cerca una promo"
          type="search"
          size="sm"
          placeholder="Cerca una promo"
          value={search}
          onChange={setSearch}
          className="w-56"
        />
      </div>

      <div className={BO_TABLE_WRAP}>
        <table className={BO_TABLE}>
          <thead>
            <tr className={BO_THEAD_ROW}>
              <th className={BO_TH}>Promo</th>
              <th className={BO_TH}>Periodo</th>
              <th className={BO_TH}>Verdetto</th>
              <th className={cn(BO_TH, 'text-right')}>Guadagno medio</th>
              <th className={BO_TH}>{source || 'Confronto'}</th>
              <th className={BO_TH}>Sito</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className={BO_EMPTY_CELL}>
                  {!page
                    ? loading
                      ? 'Caricamento delle promo…'
                      : 'Promo non caricate.'
                    : page.promos.length === 0
                      ? 'Nessuna promo letta finora.'
                      : 'Nessuna promo con questi filtri.'}
                </td>
              </tr>
            ) : (
              visible.map((p) => (
                <PromoRow key={p.id} promo={p} source={source} onOpen={() => setOpenId(p.id)} />
              ))
            )}
          </tbody>
        </table>
      </div>

      {page && <OnlySignalsPanel page={page} />}
      {page && <SitesPanel page={page} />}

      {openId !== null && (
        <SitePromoDialog key={openId} id={openId} onClose={() => setOpenId(null)} />
      )}
    </>
  )
}
