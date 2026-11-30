import { describe, expect, it } from 'vitest'
import { bookmakersParam, coverBookmakersParam } from './bookmaker-params'

describe('coverBookmakersParam', () => {
  it('is absent when no cover is chosen', () => {
    expect(coverBookmakersParam([])).toBeUndefined()
  })
  it('books chosen: only those books, no exchange added (§14.425)', () => {
    expect(coverBookmakersParam(['staryes', 'bet365', 'eplay24', 'betsson'])).toBe(
      'bet365,betsson,eplay24,staryes',
    )
  })
  it('an exchange chosen with the books: the exchange too', () => {
    expect(coverBookmakersParam(['bwin', 'betfair'])).toBe('betfair,bwin')
  })
  it('exchanges only (the Oddsmatcher): only those exchanges, no book added', () => {
    expect(coverBookmakersParam(['betfair'])).toBe('betfair')
  })
  it('sorted without duplicates', () => {
    expect(coverBookmakersParam(['sisal', 'bwin', 'sisal'])).toBe('bwin,sisal')
  })
})

describe('bookmakersParam', () => {
  it('is absent with no selection and sorted otherwise', () => {
    expect(bookmakersParam([])).toBeUndefined()
    expect(bookmakersParam(['sisal', 'bwin', 'sisal'])).toBe('bwin,sisal')
  })
})
