/**
 * Un anno dell'evento fuori misura è quasi sempre una cifra sbagliata nel campo data e ora: il
 * 30/11 Emanuele ha trovato una SuperQuota salvata nel 2926 invece che nel 2026, rimasta in cima
 * alle giocate archiviate ordinate per data dell'evento. Il campo accetta anni fino a 275760,
 * quindi il controllo lo fanno i moduli: da cinque anni fa a due anni avanti, così restano le
 * giocate vecchie registrate dopo e gli antepost.
 */
export const EVENT_YEARS_BACK = 5
export const EVENT_YEARS_AHEAD = 2

/** Il messaggio per il campo data e ora, o `undefined` se l'anno va bene o la data è vuota. */
export function eventYearError(local: string, now: Date = new Date()): string | undefined {
  const d = new Date(local)
  if (!local || Number.isNaN(d.getTime())) return undefined
  const y = d.getFullYear()
  const current = now.getFullYear()
  if (y < current - EVENT_YEARS_BACK || y > current + EVENT_YEARS_AHEAD)
    return `L'anno ${y} sembra sbagliato: controlla la data`
  return undefined
}
