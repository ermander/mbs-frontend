import { describe, expect, it } from 'vitest'

import {
  betDetailHref,
  bonusShare,
  linkableBonusLegs,
  originLabel,
  originOptions,
  splitRest,
  splitSentence,
} from '@/lib/profit-tracker/bonus-origin'
import type { BetLeg, BonusOrigin } from '@/types/profit-tracker'

const leg = (over: Partial<BetLeg> = {}): BetLeg => ({
  id: 'l1',
  betId: '7',
  eventoData: '2026-12-02T19:45:00.000Z',
  sport: 'calcio',
  eventoNome: 'Roma vs Lazio',
  competizione: 'Serie A',
  mercato: '1X2',
  metodo: 'punta',
  tipoBonus: 'bonus',
  accountId: 'a1',
  stake: 0,
  quota: 2.1,
  rischio: 0,
  bonusValore: 20,
  movimento: 0,
  statoEvento: 'vinto',
  ...over,
})

const origin = (over: Partial<BonusOrigin> = {}): BonusOrigin => ({
  betId: '3',
  eventoNome: 'Lanús vs Tigre',
  eventoData: '2026-11-10T20:00:00.000Z',
  categoria: 'risultato_goal',
  archiviata: true,
  rimborso: 40,
  giocato: 32,
  daGiocare: 8,
  ...over,
})

describe('bonus-origin', () => {
  it('only punta legs played with a bonus can be linked', () => {
    const legs = [
      leg({ id: 'a' }),
      leg({ id: 'b', tipoBonus: 'freebet' }),
      leg({ id: 'c', metodo: 'banca' }),
      leg({ id: 'd', tipoBonus: 'none' }),
    ]
    expect(linkableBonusLegs(legs).map((l) => l.id)).toEqual(['a'])
  })

  it('the share is the bonus once settled, net of commission when won, 0 when open or void', () => {
    expect(bonusShare(leg())).toBe(20)
    expect(bonusShare(leg({ statoEvento: 'perso' }))).toBe(20)
    expect(bonusShare(leg({ commissionePercentuale: 5 }))).toBe(19)
    expect(bonusShare(leg({ statoEvento: 'in_corso' }))).toBe(0)
    expect(bonusShare(leg({ statoEvento: 'annullato' }))).toBe(0)
    expect(bonusShare(leg({ tipoBonus: 'freebet' }))).toBe(0)
  })

  it('labels an origin with what is still to play', () => {
    expect(originLabel(origin())).toMatch(/^Lanús vs Tigre · \d\d\/11 · Risultato \+ Goal · da giocare 8,00 €$/)
    expect(originLabel(origin({ daGiocare: 0, giocato: 40 }))).toMatch(/già giocato$/)
    expect(originLabel(origin({ rimborso: 0, giocato: 15, daGiocare: 0 }))).toMatch(/giocati 15,00 €$/)
  })

  it('lists the origins without the bet itself, the linked one first if missing', () => {
    const linked = origin({ betId: '9', eventoNome: 'Old' })
    const opts = originOptions([origin(), origin({ betId: '7' })], '7', [linked])
    expect(opts.map((o) => o.value)).toEqual(['9', '3'])
    expect(originOptions([origin()], '7', [origin()]).map((o) => o.value)).toEqual(['3'])
  })

  it('links to the right detail page', () => {
    expect(betDetailHref('3', true)).toBe('/profit-tracker/giocate-archiviate/3')
    expect(betDetailHref('3', false)).toBe('/profit-tracker/giocate-in-corso/3')
  })

  it('says what the Report does with the leg', () => {
    expect(splitSentence(leg(), 'surebet', 'risultato_goal')).toBe(
      'Il Report conta 20,00 € in Risultato + Goal e il resto della giocata in Surebet.',
    )
    expect(splitSentence(leg({ statoEvento: 'in_corso' }), 'valuebet', 'risultato_goal')).toBe(
      'Quando la gamba si chiude, il Report conta 20,00 € in Risultato + Goal e il resto in Valuebet.',
    )
    expect(splitSentence(leg({ statoEvento: 'annullato' }), 'surebet', 'risultato_goal')).toMatch(
      /annullata/,
    )
    expect(splitSentence(leg(), 'risultato_goal', 'risultato_goal')).toMatch(/stessa sezione/)
    expect(splitSentence(leg(), 'surebet', null)).toMatch(/^Scegli la giocata/)
    expect(splitSentence(leg(), 'surebet', 'risultato_goal', 1)).toBe(
      'Il Report conta 20,00 € in Risultato + Goal e il resto della giocata, +1,00 €, in Surebet.',
    )
  })

  it('splitRest: the real-money result of a closed bet, null while a leg is open', () => {
    const bonusLeg = leg({ id: 'b', stake: 0, bonusValore: 20, quota: 2.1, statoEvento: 'vinto', movimento: 42 })
    const cover = leg({ id: 'c', tipoBonus: 'none', bonusValore: 0, stake: 21, quota: 2, statoEvento: 'perso', movimento: -21 })
    const origin = (id: string) => (id === 'b' ? 'risultato_goal' : null)
    expect(splitRest([bonusLeg, cover], origin, 'surebet')).toBe(1)
    expect(splitRest([bonusLeg, cover], () => null, 'surebet')).toBe(21)
    expect(splitRest([bonusLeg, { ...cover, statoEvento: 'in_corso' }], origin, 'surebet')).toBeNull()
    const lost = { ...bonusLeg, statoEvento: 'perso' as const, movimento: 0 }
    expect(splitRest([lost], (id) => (id === 'b' ? 'risultato_goal' : null), 'valuebet')).toBe(-20)
  })
})
