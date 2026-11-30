import { describe, expect, it } from 'vitest'

import { eventYearError } from './event-date'

const NOW = new Date('2026-11-30T19:00:00')

describe('eventYearError', () => {
  it("segnala l'anno scritto male, come il 2926 della SuperQuota", () => {
    expect(eventYearError('2926-10-30T01:10', NOW)).toBe(
      "L'anno 2926 sembra sbagliato: controlla la data",
    )
    expect(eventYearError('2126-10-30T01:10', NOW)).toBeDefined()
    expect(eventYearError('0026-10-30T01:10', NOW)).toBeDefined()
    expect(eventYearError('2020-10-30T01:10', NOW)).toBeDefined()
  })
  it('lascia passare le date vicine, quelle registrate dopo e gli antepost', () => {
    expect(eventYearError('2026-10-30T01:10', NOW)).toBeUndefined()
    expect(eventYearError('2021-05-01T20:45', NOW)).toBeUndefined()
    expect(eventYearError('2028-07-19T21:00', NOW)).toBeUndefined()
  })
  it('non dice niente sulla data vuota o non valida (ci pensa «Indica data e ora»)', () => {
    expect(eventYearError('', NOW)).toBeUndefined()
    expect(eventYearError('x', NOW)).toBeUndefined()
  })
})
