import { describe, expect, it } from 'vitest'

import type { SitePromo } from '@/types/site-promos'
import { DEFAULT_GROUPS, comparison, countGroups, filterPromos, groupOf } from './site-promos'

const promo = (o: Partial<SitePromo>): SitePromo => ({
  id: 1,
  site: 'zonagioco',
  siteName: 'ZonaGioco',
  url: 'https://example.com/promo',
  title: 'Cashback slot',
  category: 'Casinò',
  startsAt: null,
  endsAt: null,
  firstSeenAt: '2026-12-25T08:00:00Z',
  lastSeenAt: '2026-12-25T08:00:00Z',
  readError: null,
  versions: 1,
  status: 'done',
  type: 'rimborso-casino',
  verdict: 'conviene',
  gain: 3.5,
  toCheck: false,
  analyzedAt: '2026-12-25T08:05:00Z',
  signals: [],
  agreement: null,
  ...o,
})

describe('groupOf', () => {
  it('follows the verdict, with the two that need a look together', () => {
    expect(groupOf(promo({}))).toBe('conviene')
    expect(groupOf(promo({ verdict: 'in-attesa' }))).toBe('da-guardare')
    expect(groupOf(promo({ verdict: 'da-guardare' }))).toBe('da-guardare')
    expect(groupOf(promo({ verdict: 'scartata' }))).toBe('non-conviene')
    expect(groupOf(promo({ verdict: 'altro-tipo', type: 'classifica' }))).toBe('altro-tipo')
  })
  it('tells a promo still to read from one that could not be read', () => {
    expect(groupOf(promo({ status: 'pending', verdict: null }))).toBe('da-leggere')
    expect(groupOf(promo({ status: 'failed', verdict: null }))).toBe('errore')
    expect(groupOf(promo({ status: null, verdict: null, readError: 'HTTP 500' }))).toBe('errore')
    expect(groupOf(promo({ status: null, verdict: null }))).toBe('da-leggere')
    // A text read before stays good when today's reading failed
    expect(groupOf(promo({ readError: 'HTTP 500' }))).toBe('conviene')
  })
})

describe('filterPromos', () => {
  const list = [
    promo({ id: 1 }),
    promo({ id: 2, site: 'sportbet', siteName: 'Sportbet', title: 'Gioca 50 € e ricevi 5 €' }),
    promo({ id: 3, verdict: 'altro-tipo', type: 'classifica', title: 'Torneo slot' }),
  ]
  const f = { groups: DEFAULT_GROUPS, site: '', type: '', search: '' }
  it('leaves the other types out until asked', () => {
    expect(filterPromos(list, f).map((p) => p.id)).toEqual([1, 2])
    expect(filterPromos(list, { ...f, groups: ['altro-tipo'] }).map((p) => p.id)).toEqual([3])
  })
  it('narrows by site, type and every word of the search', () => {
    expect(filterPromos(list, { ...f, site: 'sportbet' }).map((p) => p.id)).toEqual([2])
    expect(filterPromos(list, { ...f, type: 'gioca-e-ricevi' })).toEqual([])
    expect(filterPromos(list, { ...f, search: 'ricevi SPORTBET' }).map((p) => p.id)).toEqual([2])
    expect(filterPromos(list, { ...f, search: 'ricevi zonagioco' })).toEqual([])
  })
})

it('counts groups and the comparison', () => {
  const promos = [
    promo({ agreement: 'uguale' }),
    promo({ agreement: 'opposto', verdict: 'non-conviene' }),
    promo({ agreement: 'in-sospeso', verdict: 'in-attesa' }),
    promo({ agreement: 'solo-nostra' }),
  ]
  expect(countGroups(promos)).toMatchObject({ conviene: 2, 'non-conviene': 1, 'da-guardare': 1 })
  expect(comparison({ promos, onlySignals: [] })).toEqual({
    same: 1,
    opposite: 1,
    held: 1,
    onlyOurs: 1,
    onlyTheirs: 0,
    decided: 2,
  })
})
