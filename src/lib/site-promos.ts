import type { DsBadgeTone } from '@/components/landing/ds-data'
import type {
  SitePromo,
  SitePromoAgreement,
  SitePromoType,
  SitePromosPage,
} from '@/types/site-promos'

// §14.440: la logica di «Promo dai siti» senza interfaccia. Le promo si dividono in gruppi secondo
// quello che resta da fare: prima quelle con una guida, poi quelle su cui serve un occhio.

export type SitePromoGroup =
  'conviene' | 'da-guardare' | 'non-conviene' | 'altro-tipo' | 'da-leggere' | 'errore'

export const SITE_PROMO_GROUPS: Array<{ key: SitePromoGroup; label: string; tone: DsBadgeTone }> = [
  { key: 'conviene', label: 'Conviene', tone: 'profit' },
  { key: 'da-guardare', label: 'Da guardare', tone: 'warning' },
  { key: 'non-conviene', label: 'Non conviene', tone: 'loss' },
  { key: 'altro-tipo', label: 'Altri tipi', tone: 'neutral' },
  { key: 'da-leggere', label: 'Da leggere', tone: 'info' },
  { key: 'errore', label: 'Non lette', tone: 'loss' },
]

/** All'apertura solo i due tipi con la guida: gli altri sono la maggior parte. */
export const DEFAULT_GROUPS: SitePromoGroup[] = [
  'conviene',
  'da-guardare',
  'non-conviene',
  'errore',
]

export function groupOf(p: SitePromo): SitePromoGroup {
  if (p.status === 'failed') return 'errore'
  if (p.status === null) return p.readError ? 'errore' : 'da-leggere'
  if (p.status === 'pending' || p.verdict === null) return 'da-leggere'
  switch (p.verdict) {
    case 'in-attesa':
    case 'da-guardare':
      return 'da-guardare'
    case 'scartata':
      return 'non-conviene'
    default:
      return p.verdict
  }
}

export const TYPE_LABELS: Record<SitePromoType, string> = {
  'rimborso-casino': 'Rimborso casinò',
  'gioca-e-ricevi': 'Gioca e ricevi',
  'deposita-e-ricevi': 'Deposita e ricevi',
  regalo: 'Regalo',
  'punta-e-ricevi-sport': 'Punta e ricevi (sport)',
  'quota-maggiorata': 'Quota maggiorata',
  'rimborso-sport': 'Rimborso sport',
  benvenuto: 'Benvenuto',
  'premio-su-evento': 'Premio su un evento',
  'missioni-vip': 'Missioni e VIP',
  classifica: 'Classifica',
  estrazione: 'Estrazione',
  'pagamento-anticipato': 'Pagamento anticipato',
  'porta-un-amico': 'Porta un amico',
  sconosciuta: 'Tipo non riconosciuto',
}

export function agreementLabel(
  a: SitePromoAgreement,
  source: string,
): { label: string; tone: DsBadgeTone } {
  switch (a) {
    case 'uguale':
      return { label: `Anche ${source}`, tone: 'profit' }
    case 'opposto':
      return { label: `${source} la dà buona`, tone: 'loss' }
    case 'in-sospeso':
      return { label: `${source} la dà, noi in sospeso`, tone: 'warning' }
    case 'solo-nostra':
      return { label: 'Solo nostra', tone: 'info' }
  }
}

export function countGroups(promos: SitePromo[]): Record<SitePromoGroup, number> {
  const out = Object.fromEntries(SITE_PROMO_GROUPS.map((g) => [g.key, 0])) as Record<
    SitePromoGroup,
    number
  >
  for (const p of promos) out[groupOf(p)]++
  return out
}

/** Quante delle promo segnalate dalla fonte esterna hanno da noi lo stesso verdetto. */
export function comparison(page: Pick<SitePromosPage, 'promos' | 'onlySignals'>) {
  const of = (a: SitePromoAgreement) => page.promos.filter((p) => p.agreement === a).length
  const same = of('uguale')
  const opposite = of('opposto')
  return {
    same,
    opposite,
    held: of('in-sospeso'),
    onlyOurs: of('solo-nostra'),
    onlyTheirs: page.onlySignals.length,
    /** Verdetti dati da tutti e due. */
    decided: same + opposite,
  }
}

export interface SitePromoFilter {
  groups: SitePromoGroup[]
  site: string
  type: string
  search: string
}

export function filterPromos(promos: SitePromo[], f: SitePromoFilter): SitePromo[] {
  const words = f.search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return promos.filter((p) => {
    if (!f.groups.includes(groupOf(p))) return false
    if (f.site && p.site !== f.site) return false
    if (f.type && p.type !== f.type) return false
    const hay = `${p.title} ${p.siteName} ${p.category ?? ''}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}
