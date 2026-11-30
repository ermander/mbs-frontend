import { apiClient } from './client'
import type {
  MatchingsResponse,
  EventBookmaker,
  ReviewQueueListResponse,
  ReviewQueueStats,
  ReviewQueueStatus,
  ProviderBudget,
  HealthReport,
  OddsHealthResponse,
  MetricsHistory,
  UnmatchedReport,
  InactiveOddsReport,
} from '@/types/odds-collection'

export async function getMatchings(params?: {
  limit?: number
  offset?: number
  bookmaker?: string
  match_status?: string
  match_method?: string
  sport?: string
  from?: string
  to?: string
}): Promise<MatchingsResponse> {
  const response = await apiClient.get<MatchingsResponse>('/odds-collection/admin/matchings', {
    params,
  })
  return response.data
}

export async function getEventBookmakers(eventId: string): Promise<EventBookmaker[]> {
  const response = await apiClient.get<{ bookmakers: EventBookmaker[] }>(
    `/odds-collection/admin/events/${eventId}/bookmakers`,
  )
  return response.data.bookmakers
}

// --- Review queue (orphan bookmaker events) ---

export async function getReviewQueue(params?: {
  limit?: number
  offset?: number
  bookmakerId?: string
  status?: ReviewQueueStatus
}): Promise<ReviewQueueListResponse> {
  const response = await apiClient.get<ReviewQueueListResponse>('/odds-collection/review-queue', {
    params,
  })
  return response.data
}

export async function getReviewQueueStats(): Promise<ReviewQueueStats> {
  const response = await apiClient.get<ReviewQueueStats>('/odds-collection/review-queue/stats')
  return response.data
}

export async function attachReviewQueueItem(id: string, eventId: string): Promise<void> {
  await apiClient.post(`/odds-collection/review-queue/${id}/attach`, { eventId })
}

export async function rejectReviewQueueItem(id: string): Promise<void> {
  await apiClient.post(`/odds-collection/review-queue/${id}/reject`)
}

export async function getProviderBudget(): Promise<ProviderBudget> {
  const response = await apiClient.get<ProviderBudget>(
    '/odds-collection/review-queue/provider/budget',
  )
  return response.data
}

export async function triggerProviderSync(
  sportKey: string,
  type: 'catalog' | 'fixtures' | 'status' = 'fixtures',
): Promise<{
  type: string
  leaguesSynced?: number
  upserted?: number
  updated?: number
  apiCalls: number
}> {
  const response = await apiClient.post<{
    type: string
    leaguesSynced?: number
    upserted?: number
    updated?: number
    apiCalls: number
  }>(`/odds-collection/review-queue/provider/sync/${sportKey}`, null, { params: { type } })
  return response.data
}

export async function getOddsHealth(hours = 24): Promise<HealthReport> {
  const response = await apiClient.get<OddsHealthResponse>('/odds-collection/admin/health', {
    params: { hours },
  })
  return response.data.report
}

export async function getOddsHealthHistory(hours = 24): Promise<MetricsHistory> {
  const response = await apiClient.get<MetricsHistory>('/odds-collection/admin/health/history', {
    params: { hours },
  })
  return response.data
}

/** §14.428: le partite dei bookmaker ancora da giocare e non abbinate, una voce per partita. */
export async function getUnmatchedMatches(days = 7): Promise<UnmatchedReport> {
  const response = await apiClient.get<UnmatchedReport>('/odds-collection/review-queue/unmatched', {
    params: { days },
  })
  return response.data
}

/** Collega tutte le righe di una partita alla stessa partita del palinsesto. */
export async function attachReviewQueueGroup(
  ids: string[],
  eventId: string,
): Promise<{ attached: number; skipped: number; failed: Array<{ id: string; error: string }> }> {
  const response = await apiClient.post<{
    attached: number
    skipped: number
    failed: Array<{ id: string; error: string }>
  }>('/odds-collection/review-queue/attach-group', { ids, eventId })
  return response.data
}

/** §14.428: ogni quota delle partite da giocare, usata dal matcher o il motivo per cui non lo è. */
export async function getInactiveOdds(fresh = false): Promise<InactiveOddsReport> {
  const response = await apiClient.get<InactiveOddsReport>(
    '/odds-collection/admin/health/inactive-odds',
    { params: fresh ? { fresh: 1 } : undefined },
  )
  return response.data
}
