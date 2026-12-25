// §14.440 «Promo dai siti»: le forme delle due rotte /backoffice/site-promos del backend.

export type SitePromoType =
  | 'rimborso-casino'
  | 'gioca-e-ricevi'
  | 'deposita-e-ricevi'
  | 'regalo'
  | 'punta-e-ricevi-sport'
  | 'quota-maggiorata'
  | 'rimborso-sport'
  | 'benvenuto'
  | 'premio-su-evento'
  | 'missioni-vip'
  | 'classifica'
  | 'estrazione'
  | 'pagamento-anticipato'
  | 'porta-un-amico'
  | 'sconosciuta'

export type SitePromoVerdict =
  'conviene' | 'non-conviene' | 'da-guardare' | 'in-attesa' | 'scartata' | 'altro-tipo'

/** La nostra bozza e il segnale esterno sulla stessa pagina: chi dice cosa. */
export type SitePromoAgreement = 'uguale' | 'opposto' | 'in-sospeso' | 'solo-nostra'

export interface SitePromoSignal {
  title: string | null
  value: number | null
  seenAt: string
}

export interface SitePromo {
  id: number
  site: string
  siteName: string
  url: string
  title: string
  category: string | null
  startsAt: string | null
  endsAt: string | null
  firstSeenAt: string
  lastSeenAt: string
  readError: string | null
  /** Testi letti di questa pagina: più di uno vuol dire che è cambiata. */
  versions: number
  status: 'pending' | 'done' | 'failed' | null
  type: SitePromoType | null
  verdict: SitePromoVerdict | null
  gain: number | null
  /** Qualcosa che il codice non ha ritrovato nei termini. */
  toCheck: boolean
  analyzedAt: string | null
  signals: SitePromoSignal[]
  agreement: SitePromoAgreement | null
}

export interface SitePromoSiteReport {
  listed: number
  created: number
  read: number
  changed: number
  errors: number
  error: string | null
}

export interface SitePromosPage {
  /** Il nome della fonte dei segnali con cui ci confrontiamo. */
  signalSource: string
  sites: Array<{ slug: string; name: string }>
  state: {
    day: string
    startedAt: string
    finishedAt: string | null
    sites: Record<string, SitePromoSiteReport>
    apiError: string | null
  } | null
  /** Dollari spesi oggi per la lettura con Claude. */
  spentToday: number
  pending: number
  promos: SitePromo[]
  /** Segnali su siti che leggiamo, senza una nostra promo sulla stessa pagina. */
  onlySignals: Array<{
    site: string
    siteName: string
    title: string | null
    url: string
    value: number | null
    seenAt: string
    expiresAt: string | null
  }>
}

export interface SitePromoDetail {
  id: number
  title: string
  url: string
  terms: string | null
  guide: string | null
  /** Il calcolo del guadagno, riga per riga. */
  lines: string[]
  reason: string | null
  checks: {
    typeReason: string
    summary: string
    /** Frasi citate che nei termini non ci sono. */
    unfound: Array<{ field: string; quote: string }>
    unquoted: string[]
    contradictions: string[]
    missing: string[]
  } | null
  quotes: Array<{ field: string; quote: string }>
  lastError: string | null
  model: string | null
  costUsd: number | null
  readAt: string | null
}
