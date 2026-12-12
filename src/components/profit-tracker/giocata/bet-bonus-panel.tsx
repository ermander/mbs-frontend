'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'

import { OmDropdown } from '@/components/strumenti/scanner-v2/om-ds'
import type { GNoticeData } from '@/components/profit-tracker/giocate-in-corso/giocate-ds'
import { getErrorMessage } from '@/lib/error-utils'
import {
  betDetailHref,
  linkableBonusLegs,
  originOptions,
  originRemainder,
  shortDay,
  splitRest,
  splitSentence,
} from '@/lib/profit-tracker/bonus-origin'
import { STATO_LABEL } from '@/lib/profit-tracker/bet-detail'
import { getCategoryLabel } from '@/lib/profit-tracker/categories'
import {
  getBetBonusInfo,
  listBonusOrigins,
  setLegBonusOrigin,
} from '@/services/api/profit-tracker-client'
import type { BetBonusInfo, BetLeg, BonusOrigin, OngoingBet } from '@/types/profit-tracker'

const eur = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * §14.435: il bonus nel riepilogo della giocata, in corso e archiviata.
 *
 * - Sulle gambe «Bonus»: «Generato da», la giocata che ha generato il bonus (le giocate con un
 *   rimborso, prima quelle con ancora qualcosa da giocare). Il Report sposta il valore del bonus
 *   nella sezione di quella giocata e lascia qui il resto; i saldi non cambiano.
 * - Sulla giocata che ha generato un rimborso (la Risultato + Goal persa sullo 0-0): quanto ha
 *   generato, quanto è stato giocato e dove.
 *
 * Si modifica anche dall'Archivio: serve a sistemare le giocate passate.
 */
export function BetBonusPanel({
  bet,
  legs,
  onLegsChanged,
  onNotice,
}: {
  bet: OngoingBet
  legs: BetLeg[]
  /** Rilegge la giocata dopo un collegamento (le gambe nello store). */
  onLegsChanged: () => Promise<void>
  onNotice: (notice: GNoticeData) => void
}) {
  const bonusLegs = useMemo(() => linkableBonusLegs(legs), [legs])
  const hasBonusLegs = bonusLegs.length > 0
  const [info, setInfo] = useState<BetBonusInfo | null>(null)
  const [origins, setOrigins] = useState<BonusOrigin[]>([])
  const [busyLeg, setBusyLeg] = useState<string | null>(null)
  // Un backend senza il §14.435 non ha le rotte: il riquadro resta nascosto.
  const [unavailable, setUnavailable] = useState(false)

  const loadInfo = useCallback(async () => {
    try {
      setInfo(await getBetBonusInfo(bet.id))
    } catch {
      // Un backend senza il §14.435 non ha la rotta: il riquadro resta nascosto.
      setInfo(null)
    }
  }, [bet.id])

  useEffect(() => {
    let cancelled = false
    getBetBonusInfo(bet.id)
      .then((value) => {
        if (!cancelled) {
          setInfo(value)
          setUnavailable(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInfo(null)
          setUnavailable(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [bet.id])

  useEffect(() => {
    if (!hasBonusLegs) return
    let cancelled = false
    listBonusOrigins()
      .then((items) => {
        if (!cancelled) setOrigins(items)
      })
      .catch(() => {
        if (!cancelled) setOrigins([])
      })
    return () => {
      cancelled = true
    }
  }, [hasBonusLegs])

  const linkedOrigins = useMemo(() => info?.origini.map((o) => o.origine) ?? [], [info])
  // Due righe per voce (evento e giorno, poi sezione e quanto resta): il riquadro è stretto e su
  // una riga sola «da giocare» finiva tagliato. L'etichetta intera resta per la ricerca.
  const options = useMemo(
    () =>
      originOptions(origins, bet.id, linkedOrigins).map(({ value, label, origin }) => ({
        value,
        label,
        render: (
          <span className="flex min-w-0 flex-col">
            <span className="truncate">
              {origin.eventoNome} · {shortDay(origin.eventoData)}
            </span>
            <span className="ds-caption truncate text-ds-ink-muted">
              {getCategoryLabel(origin.categoria)} · {originRemainder(origin)}
            </span>
          </span>
        ),
      })),
    [origins, bet.id, linkedOrigins],
  )

  const link = async (leg: BetLeg, origineBetId: string | null) => {
    if ((leg.bonusOrigineBetId ?? null) === origineBetId) return
    setBusyLeg(leg.id)
    try {
      await setLegBonusOrigin(bet.id, leg.id, origineBetId)
      await Promise.all([onLegsChanged(), loadInfo(), listBonusOrigins().then(setOrigins)])
      const chosen = options.find((o) => o.value === origineBetId)
      onNotice(
        origineBetId
          ? { title: 'Bonus collegato', text: chosen ? chosen.label.split(' · ')[0] : 'Fatto.' }
          : { title: 'Collegamento tolto', text: 'La giocata conta di nuovo tutta nella sua sezione.' },
      )
    } catch (err) {
      toast.error(getErrorMessage(err) ?? 'Impossibile collegare il bonus.')
    } finally {
      setBusyLeg(null)
    }
  }

  const rimborso = info?.rimborso ?? null
  if (unavailable || (!hasBonusLegs && !rimborso)) return null

  const categoria = bet.categoria ?? 'matched_betting'
  const rest = splitRest(
    legs,
    (legId) => info?.origini.find((o) => o.legId === legId)?.origine.categoria,
    categoria,
  )

  return (
    <>
      <div className="h-px bg-ds-line" />
      <section aria-label="Bonus" className="flex flex-col gap-4">
        {bonusLegs.map((leg) => {
          const origine = info?.origini.find((o) => o.legId === leg.id)?.origine ?? null
          const label =
            bonusLegs.length > 1
              ? `Bonus ${eur.format(leg.bonusValore ?? 0)} € (${leg.selezione || leg.mercato}): generato da`
              : `Bonus ${eur.format(leg.bonusValore ?? 0)} €: generato da`
          return (
            <div key={leg.id} className="flex flex-col gap-1.5">
              <OmDropdown
                id={`bonus-origine-${leg.id}`}
                label={label}
                allLabel="Nessuna giocata"
                single
                options={options}
                selected={leg.bonusOrigineBetId ? [leg.bonusOrigineBetId] : []}
                onChange={(next) => void link(leg, next[0] ?? null)}
                disabled={busyLeg != null}
                emptyText="Nessuna giocata con un rimborso con questo nome."
                panelWidth={320}
                floating
                alignBelow
                className="gap-1"
              />
              <p className="ds-caption m-0 text-pretty text-ds-ink-muted">
                {splitSentence(leg, categoria, origine?.categoria ?? null, rest)}
              </p>
              {origine && (
                <Link
                  href={betDetailHref(origine.betId, origine.archiviata)}
                  className="ds-caption font-medium text-ds-brand underline-offset-4 hover:underline"
                >
                  Apri {origine.eventoNome}
                </Link>
              )}
            </div>
          )
        })}

        {rimborso && (
          <div className="flex flex-col gap-2">
            <div>
              <div className="ds-caption text-ds-ink-muted">Rimborso generato</div>
              <div className="ds-num-xl text-xl leading-7 whitespace-nowrap">
                {eur.format(rimborso.rimborso)} €
              </div>
              <div className="ds-caption text-ds-ink-muted tabular-nums">
                Giocato {eur.format(rimborso.giocato)} € · da giocare{' '}
                {eur.format(rimborso.daGiocare)} €
              </div>
            </div>
            {rimborso.conversioni.length > 0 ? (
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {rimborso.conversioni.map((c) => (
                  <li key={c.legId} className="ds-caption flex flex-col text-ds-ink-muted">
                    <Link
                      href={betDetailHref(c.betId, c.archiviata)}
                      className="font-medium text-ds-ink underline-offset-4 hover:underline"
                    >
                      {c.eventoNome} · {shortDay(c.eventoData)}
                    </Link>
                    <span className="tabular-nums">
                      {getCategoryLabel(c.categoria)} · bonus {eur.format(c.bonus)} € ·{' '}
                      {STATO_LABEL[c.statoEvento].toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ds-caption m-0 text-pretty text-ds-ink-muted">
                Quando lo giochi, collega la gamba bonus a questa giocata dal dettaglio della
                giocata che lo gioca: il Report conterà il bonus qui.
              </p>
            )}
          </div>
        )}
      </section>
    </>
  )
}
