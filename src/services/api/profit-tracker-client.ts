import { getResponseStatus } from '@/lib/error-utils'
import { apiClient } from './client'
import type {
  Account,
  AccountMovement,
  AccountOpenStakes,
  AccountMovementStato,
  AccountMovementType,
  ActivityFeedFilters,
  ActivityFeedResult,
  ActivityFeedSummary,
  ArchivedBet,
  BetBonusInfo,
  BetCategory,
  BetLeg,
  BetLegRealizedLedgerListFilters,
  BetLegRealizedLedgerListResult,
  BetLegRealizedLedgerSummaryParams,
  BetLegRealizedLedgerSummaryResult,
  BonusOrigin,
  Book,
  EnabledStatus,
  Holder,
  OngoingBet,
  PaymentMethod,
  ProfitGoalsResult,
  ProfitGoalsUpdate,
  ProfitReportDetailResult,
  ProfitReportFilters,
  ProfitReportResult,
  PuntateInCorsoTotale,
  MovementCategory,
  QuickBet,
  Wallet,
  WalletMovement,
  WalletMovementType,
  Reminder,
  ReminderStatus,
  Tag,
  TelegramStatus,
} from '@/types/profit-tracker'

export interface CreateHolderPayload {
  nome: string
  descrizione?: string
}

export interface GetHoldersParams {
  page?: number
  limit?: number
  nome?: string
  descrizione?: string
  stato?: string
}

export interface GetHoldersResponse {
  items: Holder[]
  total: number
}

export async function getHolders(params?: GetHoldersParams): Promise<GetHoldersResponse> {
  const response = await apiClient.get<GetHoldersResponse>('/profit-tracker/holders', {
    params: params ?? {},
  })
  return response.data
}

export async function createHolder(payload: CreateHolderPayload): Promise<Holder> {
  try {
    const response = await apiClient.post<Holder>('/profit-tracker/holders', payload)
    return response.data
  } catch (error: unknown) {
    if (getResponseStatus(error) === 409) {
      const err = new Error('HOLDER_NAME_ALREADY_EXISTS') as Error & { code: string }
      err.code = 'HOLDER_NAME_ALREADY_EXISTS'
      throw err
    }
    throw error
  }
}

export interface UpdateHolderPayload {
  // null svuota la descrizione; un campo assente resta com'è.
  descrizione?: string | null
  stato?: EnabledStatus
}

export async function updateHolder(id: string, payload: UpdateHolderPayload): Promise<Holder> {
  const response = await apiClient.patch<Holder>(`/profit-tracker/holders/${id}`, payload)
  return response.data
}

export interface CreateBookPayload {
  nome: string
  descrizione?: string
  isExchange: boolean
  genericUrl?: string | null
  externalId?: string | null
}

export interface UpdateBookPayload {
  descrizione?: string | null
  isExchange?: boolean
  genericUrl?: string | null
  externalId?: string | null
}

export interface GetBooksParams {
  page?: number
  limit?: number
  nome?: string
  descrizione?: string
}

export interface GetBooksResponse {
  items: Book[]
  total: number
}

export async function getBooks(params?: GetBooksParams): Promise<GetBooksResponse> {
  const response = await apiClient.get<GetBooksResponse>('/profit-tracker/books', {
    params: params ?? {},
  })
  return response.data
}

export async function createBook(payload: CreateBookPayload): Promise<Book> {
  try {
    const response = await apiClient.post<Book>('/profit-tracker/books', payload)
    return response.data
  } catch (error: unknown) {
    if (getResponseStatus(error) === 409) {
      const err = new Error('BOOK_NAME_ALREADY_EXISTS') as Error & { code: string }
      err.code = 'BOOK_NAME_ALREADY_EXISTS'
      throw err
    }
    throw error
  }
}

export async function updateBook(id: string, payload: UpdateBookPayload): Promise<Book> {
  const response = await apiClient.put<Book>(`/profit-tracker/books/${id}`, payload)
  return response.data
}

// ── Tags ──────────────────────────────────────────────────────────────

export interface CreateTagPayload {
  nome: string
  colore?: string
}

export interface UpdateTagPayload {
  nome?: string
  colore?: string
}

export async function getTags(): Promise<Tag[]> {
  const response = await apiClient.get<Tag[]>('/profit-tracker/tags')
  return response.data
}

export async function createTag(payload: CreateTagPayload): Promise<Tag> {
  try {
    const response = await apiClient.post<Tag>('/profit-tracker/tags', payload)
    return response.data
  } catch (error: unknown) {
    if (getResponseStatus(error) === 409) {
      const err = new Error('TAG_NAME_ALREADY_EXISTS') as Error & { code: string }
      err.code = 'TAG_NAME_ALREADY_EXISTS'
      throw err
    }
    throw error
  }
}

export async function updateTag(id: string, payload: UpdateTagPayload): Promise<Tag> {
  const response = await apiClient.patch<Tag>(`/profit-tracker/tags/${id}`, payload)
  return response.data
}

export async function deleteTag(id: string): Promise<void> {
  await apiClient.delete(`/profit-tracker/tags/${id}`)
}

export interface CreateAccountPayload {
  holderId: string
  bookId: string
  descrizione?: string
  stato: EnabledStatus
}

export interface GetAccountsParams {
  holderId?: string
  bookId?: string
  /** Comma-separated holder IDs for multi-select filter */
  holderIds?: string
  /** Comma-separated book IDs for multi-select filter */
  bookIds?: string
  status?: string
  blocked?: boolean
  page?: number
  limit?: number
  sortSaldo?: 'asc' | 'desc'
}

export interface GetAccountsResponse {
  items: Account[]
  total: number
}

export async function getAccounts(params?: GetAccountsParams): Promise<GetAccountsResponse> {
  const response = await apiClient.get<GetAccountsResponse>('/profit-tracker/accounts', {
    params: params ?? {},
  })
  return response.data
}

export async function createAccount(payload: CreateAccountPayload): Promise<Account> {
  const response = await apiClient.post<Account>('/profit-tracker/accounts', payload)
  return response.data
}

export interface UpdateAccountPayload {
  nome?: string
  descrizione?: string | null
  stato?: EnabledStatus
  bloccato?: boolean
}

export async function updateAccount(id: string, payload: UpdateAccountPayload): Promise<Account> {
  const response = await apiClient.patch<Account>(`/profit-tracker/accounts/${id}`, payload)
  return response.data
}

/** I metodi di pagamento attivi del catalogo (§14.109). */
export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const response = await apiClient.get<PaymentMethod[]>('/profit-tracker/payment-methods')
  return response.data
}

/** §14.111: le categorie attive dei movimenti di wallet (ricariche e spese). */
export async function getMovementCategories(): Promise<MovementCategory[]> {
  const response = await apiClient.get<MovementCategory[]>('/profit-tracker/movement-categories')
  return response.data
}

// Il nome non si sceglie più: è quello del metodo di pagamento (§14.109).
export interface CreateWalletPayload {
  holderId: string
  paymentMethodId: string
  descrizione?: string
  saldoIniziale?: number
  stato: EnabledStatus
}

export async function getWallets(): Promise<Wallet[]> {
  const response = await apiClient.get<Wallet[]>('/profit-tracker/wallets')
  return response.data
}

export async function createWallet(payload: CreateWalletPayload): Promise<Wallet> {
  const response = await apiClient.post<Wallet>('/profit-tracker/wallets', payload)
  return response.data
}

export interface UpdateWalletPayload {
  descrizione?: string | null
  stato?: EnabledStatus
  bloccato?: boolean
}

export async function updateWallet(id: string, payload: UpdateWalletPayload): Promise<Wallet> {
  const response = await apiClient.patch<Wallet>(`/profit-tracker/wallets/${id}`, payload)
  return response.data
}

export interface CreateAccountMovementPayload {
  accountId: string
  tipo: AccountMovementType
  walletId?: string
  valore: number
  dataRegistrazione: string
  descrizione?: string
  /** Solo per i prelievi: 'pagato' accredita subito il wallet, altrimenti resta in attesa. */
  stato?: AccountMovementStato
  dataPagamento?: string
}

export async function createAccountMovement(
  payload: CreateAccountMovementPayload,
): Promise<AccountMovement> {
  const response = await apiClient.post<AccountMovement>(
    '/profit-tracker/account-movements',
    payload,
  )
  return response.data
}

export interface GetAccountMovementsParams {
  accountId?: string
  walletId?: string
  stato?: AccountMovementStato
  fromDate?: string
  toDate?: string
}

export async function getAccountMovements(
  params?: GetAccountMovementsParams,
): Promise<AccountMovement[]> {
  const response = await apiClient.get<AccountMovement[]>('/profit-tracker/account-movements', {
    params: params ?? {},
  })
  return response.data
}

/** Segna pagato un prelievo in attesa: il wallet viene accreditato adesso. */
export async function markAccountMovementPaid(
  id: string,
  payload: { dataPagamento?: string } = {},
): Promise<AccountMovement> {
  const response = await apiClient.patch<AccountMovement>(
    `/profit-tracker/account-movements/${id}/pay`,
    payload,
  )
  return response.data
}

/** Annulla un prelievo in attesa: il conto riprende l'importo. */
export async function deleteAccountMovement(id: string): Promise<void> {
  await apiClient.delete(`/profit-tracker/account-movements/${id}`)
}

export interface CreateWalletMovementPayload {
  tipo: WalletMovementType
  walletId?: string
  fromWalletId?: string
  toWalletId?: string
  valore: number
  dataRegistrazione: string
  descrizione?: string | null
  /** §14.111: obbligatoria su ricarica e spesa, vietata sul trasferimento. */
  categoryId?: string | null
  holderId?: string | null
}

export async function createWalletMovement(
  payload: CreateWalletMovementPayload,
): Promise<WalletMovement> {
  const response = await apiClient.post<WalletMovement>('/profit-tracker/wallet-movements', payload)
  return response.data
}

/** §14.111: riclassificazione di una ricarica/spesa; valore, tipo e saldi non cambiano. */
export interface UpdateWalletMovementPayload {
  categoryId?: string
  holderId?: string | null
  descrizione?: string | null
}

export async function updateWalletMovement(
  id: string,
  payload: UpdateWalletMovementPayload,
): Promise<WalletMovement> {
  const response = await apiClient.patch<WalletMovement>(
    `/profit-tracker/wallet-movements/${id}`,
    payload,
  )
  return response.data
}

/**
 * Una pagina di giocate rapide (§14.293): filtri, ricerca e ordinamento li applica il backend.
 * `page` parte da 1; `tag` vale '__none__' per le giocate senza tag; `dal`/`al` sono giorni
 * «2026-10-21» compresi.
 */
export interface QuickBetListParams {
  page: number
  limit: number
  q?: string
  accountId?: string
  method?: string
  tag?: string
  dal?: string
  al?: string
  sort?: 'data' | 'alto' | 'basso'
}

export interface QuickBetPage {
  items: QuickBet[]
  total: number
  /** La pagina servita: il backend porta all'ultima una pagina oltre la fine. */
  page: number
  limit: number
}

export interface CreateQuickBetPayload {
  accountId: string
  quickMethod: string
  movimento: number
  dataRegistrazione: string
  tag?: string
  nota?: string
}

export interface UpdateQuickBetPayload {
  movimento?: number
  tag?: string | null
  nota?: string | null
}

export async function getQuickBetsPage(params: QuickBetListParams): Promise<QuickBetPage> {
  // Solo i filtri valorizzati: una stringa vuota non è un filtro.
  const query = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
  )
  const response = await apiClient.get<QuickBetPage>('/profit-tracker/quick-bets', {
    params: query,
  })
  return response.data
}

export async function createQuickBet(payload: CreateQuickBetPayload): Promise<QuickBet> {
  const response = await apiClient.post<QuickBet>('/profit-tracker/quick-bets', payload)
  return response.data
}

export async function updateQuickBet(
  id: string,
  payload: UpdateQuickBetPayload,
): Promise<QuickBet> {
  const response = await apiClient.patch<QuickBet>(`/profit-tracker/quick-bets/${id}`, payload)
  return response.data
}

export async function deleteQuickBet(id: string): Promise<void> {
  await apiClient.delete(`/profit-tracker/quick-bets/${id}`)
}

// Ongoing bets (giocate in corso)
export interface GetBetsParams {
  status?: string
  archiviata?: boolean
  fromDate?: string
  toDate?: string
  sport?: string
}

export interface CreateBetPayload {
  eventoData: string
  source?: 'oddsmatcher'
  categoria?: BetCategory
  sport: string
  eventoNome: string
  modalitaSaldo: string
  accountId: string
  tag?: string | null
  nota?: string | null
}

export interface BetWithLegs {
  bet: OngoingBet
  legs: BetLeg[]
}

export interface CreateBetLegPayload {
  eventoData: string
  sport: string
  eventoNome: string
  competizione: string
  mercato: string
  selezione?: string
  metodo: 'punta' | 'banca'
  tipoBonus: string
  accountId: string
  stake: number
  quota: number
  quotaRiferimento?: number
  quotaReale?: number
  rischio?: number
  bonusValore?: number
  rimborsoValore?: number
  commissionePercentuale?: number
  movimento: number
  statoEvento: string
  tag?: string | null
  posizione?: number
}

export async function getBets(params?: GetBetsParams): Promise<OngoingBet[]> {
  const response = await apiClient.get<OngoingBet[]>('/profit-tracker/bets', {
    params: params ?? {},
  })
  return response.data
}

export interface ArchivedBetListParams {
  page: number
  limit: number
  q?: string
  sport?: string
  accountId?: string
  modalitaSaldo?: string
  esito?: string
  tag?: string
  tipo?: string
  dal?: string
  al?: string
  sort?: 'evento' | 'archiviazione' | 'profitto'
}

export interface ArchivedBetPage {
  items: ArchivedBet[]
  total: number
  /** La pagina servita: il backend porta all'ultima una pagina oltre la fine. */
  page: number
  limit: number
}

/** Una pagina di giocate archiviate, filtrata e ordinata dal backend (§14.298). */
export async function getArchivedBetsPage(params: ArchivedBetListParams): Promise<ArchivedBetPage> {
  const query = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
  )
  const response = await apiClient.get<ArchivedBetPage>('/profit-tracker/bets', {
    params: { archiviata: true, ...query },
  })
  return response.data
}

export async function createBet(payload: CreateBetPayload): Promise<OngoingBet> {
  const response = await apiClient.post<OngoingBet>('/profit-tracker/bets', payload)
  return response.data
}

export async function getBetWithLegs(id: string): Promise<BetWithLegs> {
  const response = await apiClient.get<BetWithLegs>(`/profit-tracker/bets/${id}`)
  return response.data
}

export async function updateBet(
  id: string,
  payload: Partial<CreateBetPayload> & { statoEvento?: string; archiviata?: boolean },
): Promise<OngoingBet> {
  const response = await apiClient.patch<OngoingBet>(`/profit-tracker/bets/${id}`, payload)
  return response.data
}

export async function deleteBet(id: string): Promise<void> {
  await apiClient.delete(`/profit-tracker/bets/${id}`)
}

export async function createBetLegs(
  betId: string,
  payload: { legs: CreateBetLegPayload[] },
): Promise<BetLeg[]> {
  const response = await apiClient.post<BetLeg[]>(`/profit-tracker/bets/${betId}/legs`, payload)
  return response.data
}

export async function updateBetLeg(
  betId: string,
  legId: string,
  payload: Partial<
    Pick<
      BetLeg,
      | 'eventoData'
      | 'eventoNome'
      | 'mercato'
      | 'selezione'
      | 'stake'
      | 'quota'
      | 'quotaRiferimento'
      | 'commissionePercentuale'
      | 'statoEvento'
      | 'tag'
      | 'movimento'
      | 'tipoBonus'
      | 'bonusValore'
      | 'rimborsoValore'
      | 'accountId'
      | 'rischio'
    >
  > & { quotaReale?: number | null },
): Promise<BetLeg> {
  const response = await apiClient.patch<BetLeg>(
    `/profit-tracker/bets/${betId}/legs/${legId}`,
    payload,
  )
  return response.data
}

export async function deleteBetLeg(betId: string, legId: string): Promise<void> {
  await apiClient.delete(`/profit-tracker/bets/${betId}/legs/${legId}`)
}

// Reminders

export interface GetRemindersParams {
  stato?: ReminderStatus
}

export interface CreateReminderPayload {
  accountId?: string
  descrizione: string
  dataScadenza: string
  periodoNotifica: '24h' | '12h' | 'scadenza'
}

/** `accountId: null` toglie il conto dal promemoria (il backend lo accetta, §14.361). */
export type UpdateReminderPayload = Partial<Omit<CreateReminderPayload, 'accountId'>> & {
  accountId?: string | null
  stato?: ReminderStatus
}

export async function getReminders(params?: GetRemindersParams): Promise<Reminder[]> {
  const response = await apiClient.get<Reminder[]>('/profit-tracker/reminders', {
    params: params ?? {},
  })
  return response.data
}

export async function createReminder(payload: CreateReminderPayload): Promise<Reminder> {
  const response = await apiClient.post<Reminder>('/profit-tracker/reminders', payload)
  return response.data
}

export async function updateReminder(
  id: string,
  payload: UpdateReminderPayload,
): Promise<Reminder> {
  const response = await apiClient.put<Reminder>(`/profit-tracker/reminders/${id}`, payload)
  return response.data
}

export async function deleteReminder(id: string): Promise<void> {
  await apiClient.delete(`/profit-tracker/reminders/${id}`)
}

export async function completeReminder(id: string): Promise<Reminder> {
  const response = await apiClient.patch<Reminder>(`/profit-tracker/reminders/${id}/complete`, {})
  return response.data
}

// Bet leg realized P/L ledger

export async function getBetLegRealizedLedger(
  params?: BetLegRealizedLedgerListFilters,
): Promise<BetLegRealizedLedgerListResult> {
  const response = await apiClient.get<BetLegRealizedLedgerListResult>(
    '/profit-tracker/bet-leg-ledger',
    { params: params ?? {} },
  )
  return response.data
}

export async function getBetLegRealizedLedgerSummary(
  params: BetLegRealizedLedgerSummaryParams,
): Promise<BetLegRealizedLedgerSummaryResult> {
  const response = await apiClient.get<BetLegRealizedLedgerSummaryResult>(
    '/profit-tracker/bet-leg-ledger/summary',
    { params },
  )
  return response.data
}

// Unified profit summary (bet_leg_realized_ledger + quick_bets)

export async function getUnifiedProfitSummary(
  params: BetLegRealizedLedgerSummaryParams,
): Promise<BetLegRealizedLedgerSummaryResult> {
  const response = await apiClient.get<BetLegRealizedLedgerSummaryResult>(
    '/profit-tracker/unified-profit-summary',
    { params },
  )
  return response.data
}

// Profit report (sezione "Report")

export async function getProfitReport(params?: ProfitReportFilters): Promise<ProfitReportResult> {
  const response = await apiClient.get<ProfitReportResult>('/profit-tracker/report', {
    params: params ?? {},
  })
  return response.data
}

export async function getProfitReportDetail(
  params?: ProfitReportFilters & { page?: number; limit?: number },
): Promise<ProfitReportDetailResult> {
  const response = await apiClient.get<ProfitReportDetailResult>('/profit-tracker/report/detail', {
    params: params ?? {},
  })
  return response.data
}

// §14.415: monthly goals of the Report sections

export async function getProfitGoals(): Promise<ProfitGoalsResult> {
  const response = await apiClient.get<ProfitGoalsResult>('/profit-tracker/goals')
  return response.data
}

/** Sets the goals of the sections sent from the current month on (the months before keep theirs). */
export async function updateProfitGoals(obiettivi: ProfitGoalsUpdate): Promise<ProfitGoalsResult> {
  const response = await apiClient.put<ProfitGoalsResult>('/profit-tracker/goals', { obiettivi })
  return response.data
}

// §14.435: the bet that generated a bonus and the legs that play it

/** The bets that generated a bonus (or that a leg already plays): still to play first. */
export async function listBonusOrigins(q?: string): Promise<BonusOrigin[]> {
  const response = await apiClient.get<{ items: BonusOrigin[] }>('/profit-tracker/bonus-origins', {
    params: q ? { q, limit: 200 } : { limit: 200 },
  })
  return response.data.items
}

/** A bet as the origin of a bonus and as the conversion of the bonus of other bets. */
export async function getBetBonusInfo(betId: string): Promise<BetBonusInfo> {
  const response = await apiClient.get<BetBonusInfo>(`/profit-tracker/bets/${betId}/bonus`)
  return response.data
}

/** Links a «Bonus» leg to the bet that generated its bonus (null unlinks): balances do not change. */
export async function setLegBonusOrigin(
  betId: string,
  legId: string,
  origineBetId: string | null,
): Promise<BetLeg> {
  const response = await apiClient.put<BetLeg>(
    `/profit-tracker/bets/${betId}/legs/${legId}/bonus-origine`,
    { origineBetId },
  )
  return response.data
}

// Open stakes per account (drafts and legs in progress), for the calculators

export async function getAccountsOpenStakes(): Promise<{ items: AccountOpenStakes[] }> {
  const response = await apiClient.get<{ items: AccountOpenStakes[] }>(
    '/profit-tracker/accounts/open-stakes',
  )
  return response.data
}

// Puntate in corso totale

export async function getPuntateInCorsoTotale(): Promise<PuntateInCorsoTotale> {
  const response = await apiClient.get<PuntateInCorsoTotale>(
    '/profit-tracker/puntate-in-corso/totale',
  )
  return response.data
}

// Activity feed (unified transactions)

export async function getActivityFeed(params?: ActivityFeedFilters): Promise<ActivityFeedResult> {
  const response = await apiClient.get<ActivityFeedResult>('/profit-tracker/activity-feed', {
    params: params ?? {},
  })
  return response.data
}

export async function getActivityFeedSummary(
  params?: Omit<ActivityFeedFilters, 'page' | 'limit'>,
): Promise<ActivityFeedSummary> {
  const response = await apiClient.get<ActivityFeedSummary>(
    '/profit-tracker/activity-feed/summary',
    { params: params ?? {} },
  )
  return response.data
}

// Telegram linking

export interface GenerateTelegramCodeResponse {
  code: string
  expiresAt: string
}

export async function generateTelegramCode(): Promise<GenerateTelegramCodeResponse> {
  const response = await apiClient.post<GenerateTelegramCodeResponse>(
    '/profit-tracker/telegram/generate-code',
    {},
  )
  return response.data
}

export async function getTelegramStatus(): Promise<TelegramStatus> {
  const response = await apiClient.get<TelegramStatus>('/profit-tracker/telegram/status')
  return response.data
}

export async function unlinkTelegram(): Promise<void> {
  await apiClient.delete('/profit-tracker/telegram/unlink')
}
