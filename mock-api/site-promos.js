/**
 * «Promo dai siti» for the mock (§14.440), with the shapes of the backend (types/site-promos.ts):
 * the promos read from the bookmakers' sites with the draft guide, and the signals they are
 * compared with. Everything is made up: one promo per state of the page.
 */
const HOUR = 3_600_000
const DAY = 24 * HOUR

const SITES = [
  { slug: 'zonagioco', name: 'ZonaGioco' },
  { slug: 'sportbet', name: 'Sportbet' },
  { slug: 'domusbet', name: 'DomusBet' },
]

const GUIDE = [
  'Prima di iniziare: la promo vale una volta sola per codice fiscale e indirizzo IP.',
  '1. Attiva la promo sul sito entro la mezzanotte di domenica.',
  '2. Parti con un saldo di 100 € in soldi reali e gioca su una delle slot in elenco nella promo, con giri da 5 €.',
  '3. Se il saldo arriva a 120 €, fermati: hai già guadagnato e il rimborso non serve.',
  '4. Se il saldo finisce, non devi giocare altro. Il rimborso è di 20 € in bonus reale e arriva il lunedì.',
  '5. Gioca una volta sola i 20 € di bonus reale, a giri minimi, entro 3 giorni da quando arrivano.',
].join('\n')

const LINES = [
  'Costo: con 100 € di saldo si giocano in media 150 €, che con RTP 95% costano 7,50 €.',
  'Bonus reale di 20 €: vale 19 €.',
  'Il rimborso arriva circa 60 volte su 100: in media sono 11,40 €.',
  'Guadagno medio: 11,40 € − 7,50 € = 3,90 €.',
]

/** [site, title, type, verdict, gain, extra fields, detail fields] */
const PROMOS = [
  [
    'zonagioco',
    'Cashback del weekend',
    'rimborso-casino',
    'conviene',
    3.9,
    { agreement: 'uguale', signal: 4.5 },
    { guide: GUIDE, lines: LINES },
  ],
  [
    'sportbet',
    'Gioca 50 € e ricevi 5 €',
    'gioca-e-ricevi',
    'conviene',
    2.25,
    { toCheck: true, versions: 2, agreement: 'solo-nostra' },
    {
      guide:
        '1. Gioca 50 € su una slot del sito, a giri minimi.\n2. Quando arriva, gioca una volta sola i 5 € di bonus reale.',
      lines: [
        'Costo: giocare 50 € su slot con RTP 95% costa in media 2,50 €.',
        'Bonus reale di 5 €: vale 4,75 €.',
      ],
      unfound: [{ field: 'premio', quote: 'Bonus di 5 euro accreditato subito' }],
    },
  ],
  [
    'domusbet',
    'Rimborso slot del mese',
    'rimborso-casino',
    'non-conviene',
    -4.17,
    { agreement: 'opposto', signal: 6 },
    {
      guide:
        'Questa promo non conviene: giocando 100 € perderesti in media 4,17 €, anche contando il rimborso.',
      lines: ['Fun bonus di 50 €, rollover 35x: vale 5,56 €.'],
    },
  ],
  [
    'zonagioco',
    'Gratta e ricevi',
    'gioca-e-ricevi',
    'in-attesa',
    null,
    { agreement: 'in-sospeso', signal: 1.5 },
    {
      guide:
        'Guida in attesa: i termini si contraddicono: il premio è 5 € nel titolo e 3 € nella tabella.',
      contradictions: ['il premio è 5 € nel titolo e 3 € nella tabella'],
    },
  ],
  [
    'sportbet',
    'Cashback lampo',
    'rimborso-casino',
    'da-guardare',
    0.4,
    {},
    { guide: GUIDE, lines: LINES, missing: ['quando arriva il rimborso'] },
  ],
  ['domusbet', 'Torneo di Natale', 'classifica', 'altro-tipo', null, {}, {}],
  ['zonagioco', 'Bonus di benvenuto', 'benvenuto', 'altro-tipo', null, {}, {}],
  ['sportbet', 'Ricarica di Capodanno', null, null, null, { status: 'pending' }, {}],
  [
    'domusbet',
    'Missioni di gennaio',
    null,
    null,
    null,
    { status: null, versions: 0, readError: 'HTTP 500' },
    {},
  ],
]

function createSitePromosMock(now) {
  const iso = (ms) => new Date(ms).toISOString()
  const promos = PROMOS.map(([site, title, type, verdict, gain, extra], i) => {
    const { signal, ...rest } = extra
    return {
      id: i + 1,
      site,
      siteName: SITES.find((s) => s.slug === site).name,
      url: `https://example.com/${site}/promo-${i + 1}`,
      title,
      category: 'Casinò',
      startsAt: i % 3 === 2 ? null : iso(now - 2 * DAY),
      endsAt: i % 4 === 3 ? null : iso(now + (i + 1) * DAY),
      firstSeenAt: iso(now - i * 5 * HOUR),
      lastSeenAt: iso(now - HOUR),
      readError: null,
      versions: 1,
      status: 'done',
      type,
      verdict,
      gain,
      toCheck: false,
      analyzedAt: verdict ? iso(now - HOUR) : null,
      agreement: null,
      ...rest,
      signals: signal === undefined ? [] : [{ title, value: signal, seenAt: iso(now - DAY) }],
    }
  })

  const list = () => ({
    signalSource: 'Fonte esterna',
    sites: SITES,
    state: {
      day: iso(now).slice(0, 10),
      startedAt: iso(now - 2 * HOUR),
      finishedAt: iso(now - HOUR),
      sites: {
        zonagioco: { listed: 3, created: 1, read: 3, changed: 1, errors: 0, error: null },
        sportbet: { listed: 3, created: 1, read: 3, changed: 2, errors: 0, error: null },
        domusbet: { listed: 3, created: 0, read: 2, changed: 0, errors: 1, error: null },
      },
      apiError: null,
    },
    spentToday: 0.42,
    pending: 1,
    promos,
    onlySignals: [
      {
        site: 'sportbet',
        siteName: 'Sportbet',
        title: 'Calendario di Natale, giorno 24',
        url: 'https://example.com/sportbet/calendario',
        value: 3,
        seenAt: iso(now - DAY),
        expiresAt: null,
      },
    ],
  })

  const detail = (id) => {
    const p = promos.find((x) => x.id === id)
    if (!p) return null
    const d = PROMOS[id - 1][6]
    return {
      id,
      title: p.title,
      url: p.url,
      terms: p.versions
        ? `${p.title}\n\nTermini e condizioni inventati per il finto backend.`
        : null,
      guide: d.guide ?? null,
      lines: d.lines ?? [],
      reason: null,
      checks:
        p.status === 'done'
          ? {
              typeReason: 'Il premio dipende dalla posizione in classifica.',
              summary: `${p.title}: riassunto della promo in una frase.`,
              unfound: d.unfound ?? [],
              unquoted: [],
              contradictions: d.contradictions ?? [],
              missing: d.missing ?? [],
            }
          : null,
      quotes: d.lines
        ? [{ field: 'periodo', quote: 'La promo è valida fino a domenica' }, ...(d.unfound ?? [])]
        : [],
      lastError: null,
      model: p.status === 'done' ? 'claude-opus-5-6' : null,
      costUsd: p.status === 'done' ? 0.118 : null,
      readAt: p.versions ? iso(now - HOUR) : null,
    }
  }

  return { list, detail }
}

module.exports = { createSitePromosMock }
