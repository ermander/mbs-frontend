import { getCategoryLabel } from '@/lib/profit-tracker/categories'
import type { BetLeg, BonusOrigin } from '@/types/profit-tracker'

/**
 * §14.435: il bonus giocato con un'altra strategia torna alla giocata che l'ha generato.
 *
 * Una gamba «Bonus» con bonus B rende sempre esattamente B in più della stessa gamba giocata con B
 * di soldi veri, qualunque sia l'esito. Collegata alla giocata che ha generato il bonus (la
 * Risultato + Goal persa sullo 0-0), il Report sposta B nella sezione di quella giocata e lascia
 * alla sezione della giocata il risultato che avrebbe fatto con soldi veri (l'aggio della surebet,
 * l'esito della valuebet). Una gamba annullata restituisce il bonus e non sposta niente; le freebet
 * non si dividono (la puntata non torna).
 */

const eur = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const p2 = (n: number) => String(n).padStart(2, '0')

/** Le gambe che si possono collegare: di punta, giocate con un bonus. */
export function linkableBonusLegs(legs: BetLeg[]): BetLeg[] {
  return legs.filter((l) => l.metodo === 'punta' && l.tipoBonus === 'bonus')
}

/** La quota che il Report sposta (0 se la gamba è aperta o annullata), come il backend. */
export function bonusShare(leg: BetLeg): number {
  if (leg.metodo !== 'punta' || leg.tipoBonus !== 'bonus') return 0
  const bonus = leg.bonusValore ?? 0
  if (!(bonus > 0)) return 0
  if (leg.statoEvento === 'perso') return bonus
  if (leg.statoEvento === 'vinto') {
    return Number((bonus * (1 - (leg.commissionePercentuale ?? 0) / 100)).toFixed(2))
  }
  return 0
}

/** «10/11», il giorno dell'evento nel fuso del browser. */
export function shortDay(iso: string): string {
  const d = new Date(iso)
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`
}

/** L'etichetta di una giocata d'origine nel menu: evento, giorno, sezione e quanto resta da giocare. */
/** Quanto resta del rimborso: «da giocare 20,00 €», «già giocato» o, senza rimborso, quanto ci è stato giocato. */
export function originRemainder(o: BonusOrigin): string {
  return o.rimborso > 0
    ? o.daGiocare > 0
      ? `da giocare ${eur.format(o.daGiocare)} €`
      : 'già giocato'
    : `giocati ${eur.format(o.giocato)} €`
}

export function originLabel(o: BonusOrigin): string {
  return `${o.eventoNome} · ${shortDay(o.eventoData)} · ${getCategoryLabel(o.categoria)} · ${originRemainder(o)}`
}

/**
 * Le voci del menu: le giocate d'origine senza la giocata stessa, con in più quella già collegata
 * se l'elenco non la contiene (oltre il limite, o non più una giocata con rimborso).
 */
export function originOptions(
  origins: BonusOrigin[],
  betId: string,
  linked: BonusOrigin[],
): { value: string; label: string; origin: BonusOrigin }[] {
  const seen = new Set<string>()
  const out: { value: string; label: string; origin: BonusOrigin }[] = []
  for (const o of [...linked, ...origins]) {
    if (o.betId === betId || seen.has(o.betId)) continue
    seen.add(o.betId)
    out.push({ value: o.betId, label: originLabel(o), origin: o })
  }
  return out
}

/** Il dettaglio di una giocata, in corso o archiviata. */
export function betDetailHref(betId: string, archiviata: boolean): string {
  return archiviata
    ? `/profit-tracker/giocate-archiviate/${betId}`
    : `/profit-tracker/giocate-in-corso/${betId}`
}

/** Che cosa fa il Report con una gamba collegata, in una frase. */
/**
 * Quello che resta nella sezione della giocata quando è tutta chiusa: il guadagno meno le quote dei
 * bonus collegati a giocate di altre sezioni (= quanto avrebbe fatto con soldi veri). Null se c'è
 * ancora una gamba aperta.
 */
export function splitRest(
  legs: BetLeg[],
  originCategoriaOf: (legId: string) => string | null | undefined,
  betCategoria: string,
): number | null {
  const closed = new Set(['vinto', 'perso', 'annullato'])
  if (legs.length === 0 || legs.some((l) => !closed.has(l.statoEvento))) return null
  let rest = 0
  for (const l of legs) {
    rest += l.movimento ?? 0
    const origin = originCategoriaOf(l.id)
    if (origin && origin !== betCategoria) rest -= bonusShare(l)
  }
  return Math.round(rest * 100) / 100
}

const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${eur.format(Math.abs(v))} €`

export function splitSentence(
  leg: BetLeg,
  betCategoria: string,
  originCategoria: string | null,
  rest: number | null = null,
): string {
  if (!originCategoria) {
    return 'Scegli la giocata che ha generato il bonus: il Report le darà il valore del bonus e lascerà qui il resto.'
  }
  const bonus = eur.format(leg.bonusValore ?? 0)
  if (originCategoria === betCategoria) {
    return `Il bonus viene da una giocata della stessa sezione (${getCategoryLabel(originCategoria)}): la giocata resta tutta lì.`
  }
  if (leg.statoEvento === 'annullato') {
    return 'La gamba è annullata: il bonus torna disponibile e il Report non sposta niente.'
  }
  const share = bonusShare(leg)
  if (share > 0) {
    return rest === null
      ? `Il Report conta ${eur.format(share)} € in ${getCategoryLabel(originCategoria)} e il resto della giocata in ${getCategoryLabel(betCategoria)}.`
      : `Il Report conta ${eur.format(share)} € in ${getCategoryLabel(originCategoria)} e il resto della giocata, ${signed(rest)}, in ${getCategoryLabel(betCategoria)}.`
  }
  return `Quando la gamba si chiude, il Report conta ${bonus} € in ${getCategoryLabel(originCategoria)} e il resto in ${getCategoryLabel(betCategoria)}.`
}
