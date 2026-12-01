'use client'

import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

import { BO_TILE_GRID, BoMuted, BoPanel, BoStat } from '@/components/backoffice/backoffice-ds'
import { DsBadge } from '@/components/landing/ds-data'
import { dsButtonClass } from '@/components/landing/ds-primitives'
import { DsAlert } from '@/components/profit-tracker/tracker-ds'
import { cn } from '@/lib/utils'
import { getInactiveOdds } from '@/services/api/odds-collection-client'
import type { InactiveOddsReport, InactiveReason } from '@/types/odds-collection'

// §14.428: ogni quota delle partite ancora da giocare, usata dal matcher o il motivo per cui non
// lo è. La query legge tutte le righe delle partite future: si carica una volta all'apertura e poi
// solo col suo pulsante, mai col giro dei 30 secondi della pagina (il backend la tiene 2 minuti).

const REASONS: Array<{ key: InactiveReason; label: string; short: string; help: string }> = [
  {
    key: 'suspended_by_book',
    label: 'Sospesa dal bookmaker',
    short: 'Sospese dal book',
    help: 'Il bookmaker la segna sospesa o chiusa nella sua stessa lettura (mercato bloccato, in attesa di un cambio di quota).',
  },
  {
    key: 'gone_from_book',
    label: 'Sparita alla lettura dopo',
    short: 'Sparite',
    help: 'Alla lettura successiva il bookmaker non la elencava più (o ha tolto la partita): l’abbiamo sospesa noi.',
  },
  {
    key: 'book_not_read',
    label: 'Bookmaker non riletto',
    short: 'Non rilette',
    help: 'Il bookmaker non l’ha riconfermata entro la tolleranza: la spegne il controllo periodico. Di solito un book fermo o che non legge più quella competizione.',
  },
  {
    key: 'price_one',
    label: 'Quota a 1.00',
    short: 'A 1.00',
    help: 'Il bookmaker la mostra a 1.00: è bloccata, non si gioca.',
  },
  {
    key: 'market_out_of_scope',
    label: 'Mercato fuori perimetro',
    short: 'Mercato fuori',
    help: 'Mercato che dal §14.407 non leggiamo più (fuori da 1X2, DC, GG/NG, U/O 0.5-5.5, 1X2 + GG/NG a tempo pieno): resta da una lettura di prima.',
  },
  {
    key: 'competition_off',
    label: 'Competizione spenta',
    short: 'Comp. spenta',
    help: 'La competizione è spenta in «Competizioni da leggere»: la quota resta da una lettura di prima.',
  },
  {
    key: 'active_not_reconfirmed',
    label: 'Attiva ma non riconfermata',
    short: 'Attive vecchie',
    help: 'Ancora attiva in tabella, ma il bookmaker non l’ha riconfermata entro la tolleranza: il matcher la scarta finché il controllo periodico non la spegne.',
  },
  {
    key: 'active_competition_off',
    label: 'Attiva, competizione spenta',
    short: 'Attive comp. spenta',
    help: 'Attiva e fresca, ma su una competizione spenta: il matcher la ignora (bet365 legge tutto il calcio).',
  },
  {
    key: 'active_event_off',
    label: 'Attiva, partita non in programma',
    short: 'Attive partita ferma',
    help: 'Attiva, ma la partita del palinsesto non è più in programma (rinviata, sospesa, cancellata): il matcher la ignora.',
  },
]

const num = (n: number) => n.toLocaleString('it-IT')

function pct(part: number, whole: number): string {
  if (whole <= 0) return '—'
  return `${((100 * part) / whole).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`
}

function hours(seconds: number): string {
  const h = seconds / 3600
  return Number.isInteger(h) ? `${h} h` : `${Math.round(seconds / 60)} min`
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
}

const INNER_THEAD = 'text-xs text-ds-ink-muted'

export function InactiveOddsPanel() {
  const [report, setReport] = useState<InactiveOddsReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)

  // Lo stato cambia solo nei callback della promise (react-hooks/set-state-in-effect).
  const load = useCallback(
    (fresh: boolean) =>
      getInactiveOdds(fresh)
        .then((data) => {
          setReport(data)
          setError(null)
        })
        .catch(() => setError('Errore nel conteggio delle quote non attive.'))
        .finally(() => setBusy(false)),
    [],
  )

  useEffect(() => {
    void load(false)
  }, [load])

  const reload = () => {
    setBusy(true)
    void load(true)
  }

  const t = report?.totals
  const notUsed = t ? t.total - t.usable : 0
  // Nella tabella per bookmaker solo i motivi che hanno almeno una quota: nove colonne sono troppe.
  const shown = report ? REASONS.filter((r) => report.totals.reasons[r.key] > 0) : []

  return (
    <BoPanel
      title="Quote non attive e perché"
      aside={report ? `contate alle ${formatTime(report.generatedAt)}` : undefined}
      actions={
        <button
          type="button"
          onClick={reload}
          disabled={busy}
          className={cn(dsButtonClass('secondary', 'sm'), 'disabled:opacity-60')}
        >
          <RefreshCw className={cn('h-4 w-4', busy && 'animate-spin')} aria-hidden />
          Ricalcola
        </button>
      }
    >
      {error && <DsAlert>{error}</DsAlert>}
      {!report && busy && <BoMuted className="py-4 text-center">Conteggio delle quote…</BoMuted>}

      {report && t && (
        <div className="flex flex-col gap-5">
          <BoMuted>
            Tutte le quote delle partite non ancora iniziate, una per esito: quelle che il matcher
            usa e, per le altre, il motivo. Tolleranza di riconferma{' '}
            {hours(report.toleranceSeconds)}
            {report.marketScope ? '' : ' · perimetro dei mercati spento (ODDS_MARKET_SCOPE=0)'}.
          </BoMuted>

          <div className={BO_TILE_GRID}>
            <BoStat label="Quote delle partite da giocare" value={num(t.total)} />
            <BoStat label="Usate dal matcher" value={num(t.usable)} hint={pct(t.usable, t.total)} />
            <BoStat label="Non usate" value={num(notUsed)} hint={pct(notUsed, t.total)} />
            <BoStat
              label="Spente nelle ultime 24 h"
              value={num(t.suspendedLast24h)}
              title="Quote non attive la cui ultima modifica è delle ultime 24 ore"
            />
          </div>

          {/* Per motivo: il «perché» con la spiegazione */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className={INNER_THEAD}>
                <tr className="text-left">
                  <th className="pr-3 pb-2 font-semibold">Motivo</th>
                  <th className="pr-3 pb-2 text-right font-semibold">Quote</th>
                  <th className="pr-3 pb-2 text-right font-semibold">Sul totale</th>
                  <th className="pb-2 font-semibold">Cosa vuol dire</th>
                </tr>
              </thead>
              <tbody>
                {REASONS.map((r) => (
                  <tr key={r.key} className="border-t border-ds-line align-top">
                    <td className="py-2 pr-3 whitespace-nowrap text-ds-ink">
                      {r.label}
                      {r.key.startsWith('active_') && (
                        <DsBadge tone="warning" className="ml-2">
                          attiva
                        </DsBadge>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-right text-ds-ink tabular-nums">
                      {num(t.reasons[r.key])}
                    </td>
                    <td className="py-2 pr-3 text-right text-ds-ink-muted tabular-nums">
                      {pct(t.reasons[r.key], t.total)}
                    </td>
                    <td className="py-2 text-xs text-ds-ink-muted">{r.help}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Per bookmaker */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className={INNER_THEAD}>
                <tr className="text-left">
                  <th className="pr-3 pb-2 font-semibold">Bookmaker</th>
                  <th className="pr-3 pb-2 text-right font-semibold">Quote</th>
                  <th className="pr-3 pb-2 text-right font-semibold">Usate</th>
                  {shown.map((r) => (
                    <th
                      key={r.key}
                      title={r.label}
                      className="pr-3 pb-2 text-right font-semibold whitespace-nowrap"
                    >
                      {r.short}
                    </th>
                  ))}
                  <th
                    className="pb-2 text-right font-semibold whitespace-nowrap"
                    title="Quote non attive la cui ultima modifica è delle ultime 24 ore"
                  >
                    Spente 24 h
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.bookmakers.map((b) => (
                  <tr key={b.slug} className="border-t border-ds-line">
                    <td className="py-2 pr-3 text-ds-ink">
                      {b.name}
                      <span className="ml-2 font-mono text-xs text-ds-ink-muted">{b.slug}</span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{num(b.total)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      <span className="text-ds-ink">{num(b.usable)}</span>
                      <span className="ml-1 text-xs text-ds-ink-muted">
                        {pct(b.usable, b.total)}
                      </span>
                    </td>
                    {shown.map((r) => (
                      <td
                        key={r.key}
                        className={cn(
                          'py-2 pr-3 text-right tabular-nums',
                          b.reasons[r.key] === 0 ? 'text-ds-ink-muted/60' : 'text-ds-ink',
                        )}
                      >
                        {b.reasons[r.key] === 0 ? '·' : num(b.reasons[r.key])}
                      </td>
                    ))}
                    <td className="py-2 text-right text-ds-ink-muted tabular-nums">
                      {num(b.suspendedLast24h)}
                    </td>
                  </tr>
                ))}
                {report.bookmakers.length === 0 && (
                  <tr>
                    <td colSpan={4 + shown.length} className="py-3 text-center text-ds-ink-muted">
                      Nessuna quota sulle partite da giocare.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </BoPanel>
  )
}
