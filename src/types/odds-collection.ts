// --- Event matchings response ---

export interface EventBookmaker {
  id: string
  bookmakerSlug: string
  bookmakerName: string
  bookmakerHomeName: string | null
  bookmakerAwayName: string | null
  bookmakerCompetitionName: string | null
  matchStatus: string
  matchMethod: string
  matchConfidence: number
  matchedAt: string
}

export interface EventMatching {
  id: string
  eventId: string
  matchStatus: string
  matchMethod: string
  matchConfidence: number
  matchedAt: string
  reviewedBy: string | null
  reviewedAt: string | null
  bookmakerSlug: string
  bookmakerName: string
  bookmakerHomeName: string | null
  bookmakerAwayName: string | null
  bookmakerCompetitionName: string | null
  canonicalHome: string | null
  canonicalAway: string | null
  competitionName: string
  sportName: string
  startTime: string
  eventConfirmationStatus: string
}

export interface MatchingsResponse {
  matchings: EventMatching[]
  total: number
  limit: number
  offset: number
}

// --- Review queue (orphan bookmaker events) ---

export type ReviewQueueStatus = 'pending' | 'attached' | 'rejected' | 'created_canonical'

export interface ReviewQueueItem {
  id: string
  bookmakerId: string
  bookmakerSlug: string
  scraperRunId: string | null
  bookmakerExternalId: string | null
  bookmakerHomeName: string | null
  bookmakerAwayName: string | null
  bookmakerCompetitionName: string | null
  bookmakerCountryName: string | null
  bookmakerSportName: string | null
  startTime: string | null
  rawEventPayload: Record<string, unknown>
  status: ReviewQueueStatus
  resolvedEventId: string | null
  resolvedBy: string | null
  resolvedAt: string | null
  createdAt: string
}

export interface ReviewQueueListResponse {
  items: ReviewQueueItem[]
}

export interface ReviewQueueStats {
  pending: number
  attached: number
  rejected: number
  createdCanonical: number
}

export interface ProviderBudget {
  date: string
  callsUsed: number
  planDailyLimit: number
  lastCallAt: string | null
}

// --- Health report (backoffice «Salute», GET /odds-collection/admin/health) ---

export interface HealthCron {
  name: string
  scheduledAt: string | null
  lastStartAt: string | null
  lastSuccessAt: string | null
  lastFailureAt: string | null
  lastError: string | null
  runs: number
  failures: number
  lastDurationMs: number | null
}

export interface HealthAlert {
  key: string
  severity: 'critical' | 'warning'
  title: string
  detail?: string
  since: string
  lastNotifiedAt: string
}

export interface HealthAdapter {
  slug: string
  name: string
  lastCompletedAt: string | null
  lastRunStatus: string | null
  lastRunAt: string | null
  lastError: string | null
  recentRuns: number
  recentFailed: number
  windowRuns: number
  windowEvents: number
  windowOdds: number
  windowMatched: number
  windowOrphaned: number
  /** Events of sports without catalog fixtures, set aside: neither matched nor orphaned (ADAPTER_STATUS §14.152) */
  windowOffCatalog: number
  schedulable: boolean
  skipReason: string | null
  initialized: boolean
  silentForMinutes: number
  circuitOpenUntil: string | null
  circuitFailures: number | null
  /** 'open' while calls are refused, 'probing' after the cooldown until a call succeeds, null when closed */
  circuitPhase: 'open' | 'probing' | null
}

export interface HealthBrowser {
  /** CDP_BROWSER_URL is set: the browser adapters may be scheduled. */
  configured: boolean
  endpoint: string | null
  connected: boolean
  browserVersion: string | null
  pages: Array<{ slug: string; url: string; ageMinutes: number }>
}

export interface HealthProviderRun {
  runType: string
  status: string
  startedAt: string
  completedAt: string | null
  leaguesSynced: number
  fixturesUpserted: number
  fixturesUpdated: number
  apiCallsUsed: number
  error: string | null
}

export interface HealthReport {
  now: string
  bootedAt: string
  scrapingGloballyEnabled: boolean
  thresholds: {
    adapterSilenceMinutes: number
    ingestionWindowMinutes: number
    matcherStaleMinutes: number
    matcherRebuildStaleMinutes: number
  }
  alerts: HealthAlert[]
  adapters: HealthAdapter[]
  browser: HealthBrowser
  runs: Array<{
    bookmakerSlug: string
    totalRuns: number
    successRuns: number
    failedRuns: number
    lastRunAt: string | null
    lastStatus: string | null
  }>
  hoursBack: number
  crons: HealthCron[]
  matcher: {
    rows: number
    calculatedAt: string | null
    /** Canonical markets waiting for the incremental recompute (backends from §14.77). */
    pendingMarkets?: number
    /** Older backends: events waiting; same counter under the old name. */
    pendingEvents: number
    rebuild: HealthCron | null
    tick: HealthCron | null
  }
  refresh: { trackedPairs: number; heartbeat: HealthCron | null }
  provider: { budget: ProviderBudget | null; lastRuns: HealthProviderRun[] }
  reviewQueue: Record<string, number>
  coverage: { fixturesNext48h: number; mappedNext48h: number }
  odds: Array<{ slug: string; status: string; rows: number; events: number }>
  storage: {
    databaseBytes: number
    tables: Array<{ name: string; bytes: number; liveRows: number }>
  }
}

export interface OddsHealthResponse {
  report: HealthReport
}

// --- Metric history (GET /odds-collection/admin/health/history) ---

export interface MetricPoint {
  t: string
  v: number
}

export interface MetricSeries {
  metric: string
  /** '' per le serie globali, altrimenti lo slug del bookmaker. */
  bookmaker: string
  points: MetricPoint[]
}

export interface MetricsHistory {
  hours: number
  stepMinutes: number
  sampleMinutes: number
  retentionDays: number
  series: MetricSeries[]
}

// ── «Partite non abbinate» (§14.428) ──────────────────────────────────
// Le partite dei bookmaker ancora da giocare che il matcher non ha legato a una partita del
// palinsesto, una voce per partita, con la partita del palinsesto proposta e il motivo.

/** Perché non è abbinata: orario diverso, nomi diversi alla stessa ora, nessuna partita simile, campionato che non leggiamo. */
export type UnmatchedReason = 'time' | 'names' | 'no_fixture' | 'league'

export interface UnmatchedItem {
  id: string
  bookmakerSlug: string
  bookmakerName: string
  homeName: string | null
  awayName: string | null
  competitionName: string | null
  startTime: string
  createdAt: string
}

export interface UnmatchedCandidate {
  eventId: string
  competitionName: string
  countryName: string | null
  homeName: string | null
  awayName: string | null
  startTime: string
  bookmakersMapped: number
  bookmakersWithOdds: number
  inverted: boolean
}

export interface UnmatchedGroup {
  key: string
  startTime: string
  sportName: string | null
  homeName: string | null
  awayName: string | null
  competitionName: string | null
  bookmakerCompetitionName: string | null
  inReadLeague: boolean
  reason: UnmatchedReason
  timeDiffMinutes: number | null
  beyondMatcherWindow: boolean
  candidate: UnmatchedCandidate | null
  items: UnmatchedItem[]
}

export interface UnmatchedReport {
  generatedAt: string
  days: number
  queue: { pending: number; played: number; future: number }
  rows: number
  truncated: boolean
  totals: {
    groups: number
    inReadLeagues: number
    byReason: Record<UnmatchedReason, number>
    withoutBookmakers: number
  }
  groups: UnmatchedGroup[]
}

// ── Quote non attive per motivo (§14.428) ─────────────────────────────

export type InactiveReason =
  | 'competition_off'
  | 'market_out_of_scope'
  | 'price_one'
  | 'suspended_by_book'
  | 'gone_from_book'
  | 'book_not_read'
  | 'active_competition_off'
  | 'active_event_off'
  | 'active_not_reconfirmed'

export interface InactiveOddsRow {
  slug: string
  name: string
  total: number
  usable: number
  reasons: Record<InactiveReason, number>
  suspendedLast24h: number
}

export interface InactiveOddsReport {
  generatedAt: string
  toleranceSeconds: number
  marketScope: boolean
  totals: Omit<InactiveOddsRow, 'slug' | 'name'>
  bookmakers: InactiveOddsRow[]
}
