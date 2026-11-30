/**
 * «Partite non abbinate» and «Quote non attive e perché» for the mock (§14.428), with the shapes of
 * the backend (types/odds-collection.ts): the review queue of the matches still to play grouped by
 * match, with the catalog fixture proposed and the reason, and the prices of the future matches
 * counted by reason. Everything is made up: one match per state of the page, not a copy of prod.
 * «Collega» removes the match from the list until the mock restarts.
 */
const HOUR = 3_600_000
const DAY = 24 * HOUR

const iso = (ms) => new Date(ms).toISOString()

/** A kickoff `d` days from now at hh:mm local time, a day later if that hour has gone by. */
function kickoff(now, d, hour, minute = 0) {
  const t = new Date(now + d * DAY)
  t.setHours(hour, minute, 0, 0)
  return t.getTime() > now + HOUR ? t.getTime() : t.getTime() + DAY
}

const BOOKS = {
  betsson: 'Betsson',
  codere: 'Codere',
  goldbet: 'GoldBet',
  sisal: 'Sisal',
  netbet: 'NetBet',
  zonagioco: 'ZonaGioco',
  eurobet: 'Eurobet',
}

let seq = 0
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/**
 * [reason, day, hour, sport, bookmaker league, our competition, [[book, home, away], …], candidate?]
 * candidate: [home, away, shift in minutes, books mapped, books with odds, inverted]
 */
const MATCHES = [
  [
    'names',
    0,
    20,
    'Calcio',
    'Inghilterra - Champ.',
    'Championship',
    [
      ['betsson', 'Wolverhampton Wanderers', 'West Bromwich Albion'],
      ['codere', 'Wolverhampton', 'West Bromwich'],
      ['netbet', 'Wolverhampton W.', 'West Bromwich A.'],
    ],
    ['Wolves', 'West Brom', 0, 9, 8, false],
  ],
  [
    'time',
    1,
    15,
    'Calcio',
    'Serie B',
    'Serie B',
    [['sisal', 'Bari', 'Spezia']],
    ['SSC Bari', 'Spezia', -30 * 60, 0, 0, false],
  ],
  [
    'time',
    1,
    18,
    'Calcio',
    'Coppa del Re',
    'Copa del Rey',
    [
      ['goldbet', 'Cd Tenerife', 'Siviglia'],
      ['codere', 'Tenerife', 'Sevilla'],
    ],
    ['Tenerife', 'Sevilla', 150, 2, 2, false],
  ],
  [
    'names',
    2,
    21,
    'Calcio',
    'Portogallo - Liga',
    'Primeira Liga',
    [['eurobet', 'Vitoria Guimaraes', 'Sporting Braga']],
    ['Braga', 'Vitoria SC', 0, 11, 10, true],
  ],
  [
    'no_fixture',
    2,
    19,
    'Calcio',
    'Championship',
    'Championship',
    [
      ['betsson', 'Mystery FC', 'Unknown Town'],
      ['codere', 'Mystery', 'Unknown Town'],
    ],
    null,
  ],
  [
    'league',
    0,
    16,
    'Calcio',
    'Kenya - Premier League',
    null,
    [['zonagioco', 'Gor Mahia', 'AFC Leopards']],
    null,
  ],
  [
    'league',
    1,
    13,
    'Calcio',
    'Speciali - Antepost',
    null,
    [
      ['sisal', 'Casa', 'Ospite'],
      ['goldbet', 'Casa', 'Ospite'],
    ],
    null,
  ],
  [
    'league',
    3,
    11,
    'Calcio',
    'Cina - Super League',
    null,
    [['betsson', 'Shanghai Port', 'Beijing Guoan']],
    null,
  ],
]

function buildGroups(now) {
  return MATCHES.map(([reason, d, hour, sport, bookLeague, ours, rows, cand], i) => {
    const start = kickoff(now, d, hour)
    const items = rows.map(([slug, home, away], j) => ({
      id: uuid(++seq),
      bookmakerSlug: slug,
      bookmakerName: BOOKS[slug],
      homeName: home,
      awayName: away,
      competitionName: bookLeague,
      // The second bookmaker of a match sometimes says ten minutes later.
      startTime: iso(j === 1 && i % 2 === 0 ? start + 10 * 60_000 : start),
      createdAt: iso(now - (i + 2) * HOUR),
    }))
    const candidate = cand
      ? {
          eventId: `ev-unmatched-${i + 1}`,
          competitionName: ours,
          countryName: null,
          homeName: cand[0],
          awayName: cand[1],
          startTime: iso(start + cand[2] * 60_000),
          bookmakersMapped: cand[3],
          bookmakersWithOdds: cand[4],
          inverted: cand[5],
        }
      : null
    return {
      key: candidate ? candidate.eventId : items[0].id,
      startTime: iso(start),
      sportName: sport,
      homeName: rows[0][1],
      awayName: rows[0][2],
      competitionName: ours ?? bookLeague,
      bookmakerCompetitionName: bookLeague,
      inReadLeague: reason !== 'league',
      reason,
      timeDiffMinutes: cand ? cand[2] : null,
      beyondMatcherWindow: cand ? Math.abs(cand[2]) > 24 * 60 : false,
      candidate,
      items,
    }
  })
}

const REASONS = [
  'competition_off',
  'market_out_of_scope',
  'price_one',
  'suspended_by_book',
  'gone_from_book',
  'book_not_read',
  'active_competition_off',
  'active_event_off',
  'active_not_reconfirmed',
]

/** [slug, name, usable, …the nine reasons in REASONS order, suspended in the last 24 h] */
const INACTIVE = [
  ['bet365', 'Bet365', 41_200, 0, 1_850, 0, 2_310, 640, 0, 9_840, 12, 85, 2_900],
  ['betsson', 'Betsson', 18_400, 220, 3_100, 140, 1_020, 2_450, 0, 0, 0, 30, 3_400],
  ['eurobet', 'Eurobet', 0, 0, 0, 0, 0, 0, 6_800, 0, 0, 0, 0],
  ['goldbet', 'GoldBet', 15_900, 90, 2_400, 0, 860, 1_210, 0, 0, 4, 12, 1_800],
  ['sisal', 'Sisal', 17_300, 120, 2_750, 310, 1_480, 990, 260, 0, 0, 44, 2_200],
]

function inactiveOddsReport(now) {
  const empty = () => Object.fromEntries(REASONS.map((r) => [r, 0]))
  const totals = { total: 0, usable: 0, reasons: empty(), suspendedLast24h: 0 }
  const bookmakers = INACTIVE.map(([slug, name, usable, ...rest]) => {
    const reasons = empty()
    REASONS.forEach((r, i) => {
      reasons[r] = rest[i]
      totals.reasons[r] += rest[i]
    })
    const total = usable + REASONS.reduce((s, r) => s + reasons[r], 0)
    const suspendedLast24h = rest[REASONS.length]
    totals.total += total
    totals.usable += usable
    totals.suspendedLast24h += suspendedLast24h
    return { slug, name, total, usable, reasons, suspendedLast24h }
  })
  return {
    generatedAt: iso(now),
    toleranceSeconds: 21_600,
    marketScope: true,
    totals,
    bookmakers,
  }
}

function createUnmatchedMock(now) {
  const groups = buildGroups(now)

  return {
    report(days) {
      const until = Date.now() + days * DAY
      const inWindow = groups.filter((g) => Date.parse(g.startTime) < until)
      const byReason = { time: 0, names: 0, no_fixture: 0, league: 0 }
      for (const g of inWindow) byReason[g.reason]++
      const rows = inWindow.reduce((s, g) => s + g.items.length, 0)
      return {
        generatedAt: iso(Date.now()),
        days,
        queue: { pending: 1_500 + rows, played: 1_500, future: rows },
        rows,
        truncated: false,
        totals: {
          groups: inWindow.length,
          inReadLeagues: inWindow.filter((g) => g.inReadLeague).length,
          byReason,
          withoutBookmakers: inWindow.filter(
            (g) => g.candidate && g.candidate.bookmakersMapped === 0,
          ).length,
        },
        groups: inWindow,
      }
    },

    /** Links the rows; an event id that starts with «errore» fails every row, as the backend does. */
    attachGroup(ids, eventId) {
      if (String(eventId).startsWith('errore')) {
        const error = `[ReviewQueue] Target event ${eventId} not found`
        return { attached: 0, skipped: 0, failed: ids.map((id) => ({ id, error })) }
      }
      let attached = 0
      for (let i = groups.length - 1; i >= 0; i--) {
        const g = groups[i]
        const before = g.items.length
        g.items = g.items.filter((it) => !ids.includes(it.id))
        attached += before - g.items.length
        if (g.items.length === 0) groups.splice(i, 1)
      }
      return { attached, skipped: 0, failed: [] }
    },

    inactiveOdds() {
      return inactiveOddsReport(Date.now())
    },
  }
}

module.exports = { createUnmatchedMock }
