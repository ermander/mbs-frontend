import { apiClient } from './client'
import type { SitePromoDetail, SitePromosPage } from '@/types/site-promos'

/** §14.440: le promo trovate sui siti, con il verdetto e il confronto con i segnali. */
export async function getSitePromos(): Promise<SitePromosPage> {
  const response = await apiClient.get<SitePromosPage>('/backoffice/site-promos')
  return response.data
}

/** La bozza della guida, il calcolo e i termini di una promo. */
export async function getSitePromo(id: number): Promise<SitePromoDetail> {
  const response = await apiClient.get<SitePromoDetail>(`/backoffice/site-promos/${id}`)
  return response.data
}
