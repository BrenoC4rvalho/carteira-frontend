export type BudgetTargetCode =
  | 'FIXED_COSTS'
  | 'COMFORT'
  | 'GOALS'
  | 'PLEASURES'
  | 'KNOWLEDGE'
  | 'FINANCIAL_FREEDOM';

export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly detail?: string;
  readonly title?: string;
  readonly correlationId: string | null;

  constructor(problem: ApiProblem, correlationId: string | null = null) {
    super(problem.detail || problem.title || `HTTP ${problem.status ?? 0}`);
    this.name = 'ApiError';
    this.status = problem.status ?? 0;
    this.code = problem.code;
    this.detail = problem.detail;
    this.title = problem.title;
    this.correlationId = correlationId;
  }
}

export interface ApiResponseMeta<T> {
  data: T;
  etag: string | null;
  correlationId: string | null;
}

export interface ApiPage<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface UserProfileDto {
  id: string;
  email: string;
}

export interface WalletDto {
  id: string;
  ownerId: string;
  name: string;
  zoneId: string;
  archived: boolean;
  version: number;
}

export interface WalletMemberDto {
  userId: string;
  email: string;
  joinedAt: string;
}

export interface BudgetTargetDto {
  code: BudgetTargetCode;
  percentage: string;
}

export interface BudgetTargetsDto {
  targets: BudgetTargetDto[];
  version: number;
}

export interface CategoryDto {
  id: string;
  walletId: string;
  name: string;
  archived: boolean;
  version: number;
}

export interface SubcategoryDto {
  id: string;
  walletId: string;
  categoryId: string;
  name: string;
  archived: boolean;
  version: number;
}

export interface CategoryExportDto {
  id: string;
  sourceWalletId: string;
  token: string;
  expiresAt: string;
}

export interface ImportedCategoryDto {
  id: string;
  name: string;
  status: 'created' | 'existing' | 'archived';
}

export interface CategoryImportResultDto {
  created: ImportedCategoryDto[];
  ignored: ImportedCategoryDto[];
}

export interface BankAccountDto {
  id: string;
  walletId: string;
  name: string;
  status: 'ACTIVE' | 'ARCHIVED';
  openingBalance: string;
  openingDate: string;
  currentBalance: string;
  negativeBalance: boolean;
  version: number;
}

export interface BankAccountPageDto extends ApiPage<BankAccountDto> {
  walletBalance: string;
}

export interface BankEntryDto {
  id: string;
  accountId: string;
  entryType: string;
  delta: string;
  effectiveDate: string;
  referenceType: string;
  referenceId: string;
  actorUserId: string;
}

export interface TransferDto {
  id: string;
  walletId: string;
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  effectiveDate: string;
  reversed: boolean;
  reversalDate?: string | null;
}

export interface CashTransactionDto {
  id: string;
  walletId: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  amount: string;
  plannedDate: string;
  suggestedAccountId?: string | null;
  goalCode?: BudgetTargetCode | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  status: 'PENDING' | 'PARTIAL' | 'SETTLED' | 'CANCELLED';
  settledAmount: string;
  remainingAmount: string;
  overdue: boolean;
  settledLate: boolean;
  lastSettlementDate?: string | null;
  settledDate?: string | null;
  version: number;
}

export interface CreateTransactionPayload {
  description: string;
  type: 'INCOME' | 'EXPENSE';
  amount: string;
  plannedDate: string;
  suggestedAccountId?: string;
  goalCode?: BudgetTargetCode;
  categoryId?: string;
  subcategoryId?: string;
  initialSettlement?: {
    accountId: string;
    amount: string;
    effectiveDate: string;
  };
}

export interface UpdateTransactionPayload {
  description?: string;
  plannedDate?: string;
  suggestedAccountId?: string | null;
  goalCode?: BudgetTargetCode | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  amount?: string;
  settlementCorrection?: {
    settlementId: string;
    accountId: string;
    amount: string;
    effectiveDate: string;
  };
}

export interface CashSettlementDto {
  id: string;
  transactionId: string;
  accountId: string;
  amount: string;
  effectiveDate: string;
  reversed: boolean;
  reversalDate?: string | null;
}

export interface BatchSettlementPayload {
  type: 'INCOME' | 'EXPENSE';
  ids?: string[];
  month?: string;
  accountId?: string;
  effectiveDate?: string;
  overrides?: {
    id: string;
    accountId?: string;
    effectiveDate?: string;
  }[];
}

export interface BatchSettlementResultDto {
  count: number;
  ids: string[];
  totalAmount: string;
}

export interface TransactionSeriesOccurrenceDto {
  id: string | null;
  index: number;
  plannedDate: string;
  amount: string;
  projected?: boolean;
  cancelled?: boolean;
}

export interface TransactionSeriesDto {
  id: string;
  walletId: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  mode: 'INSTALLMENTS' | 'RECURRING';
  totalAmount: string;
  firstDate: string;
  count: number | null;
  version: number;
  occurrences: TransactionSeriesOccurrenceDto[];
  protectedOccurrenceIds?: string[];
}

export interface CreateTransactionSeriesPayload {
  mode: 'INSTALLMENTS' | 'RECURRING';
  type: 'INCOME' | 'EXPENSE';
  description: string;
  totalAmount?: string;
  amount?: string;
  count?: number;
  firstDate: string;
  intervalUnit?: 'MONTH' | 'YEAR';
  intervalCount?: number;
  untilDate?: string;
  goalCode?: BudgetTargetCode;
  categoryId?: string;
  subcategoryId?: string;
  suggestedAccountId?: string;
}

export interface ChangeSeriesOccurrencePayload {
  scope: 'THIS_ONLY' | 'THIS_AND_FUTURE';
  action: 'EDIT' | 'CANCEL';
  amount?: string;
  plannedDate?: string;
  intervalUnit?: 'MONTH' | 'YEAR';
  intervalCount?: number;
  futureTotalAmount?: string;
}

export interface SchedulePriceChangePayload {
  newAmount: string;
  fromOccurrenceIndex?: number;
  effectiveFrom?: string;
}

export interface PriceChangeResultDto {
  previousAmount: string;
  newAmount: string;
  difference: string;
  firstOccurrenceIndex: number;
  firstOccurrenceDate: string;
  version: number;
}

export interface PriceChangeAlertDto {
  id: string;
  seriesId: string;
  revisionNumber: number;
  firstOccurrenceIndex: number;
  firstOccurrenceDate: string;
  previousAmount: string;
  newAmount: string;
  difference: string;
}

export interface CardCycleSummaryDto {
  closingMonth: string;
  closingDate: string;
  dueDate: string;
  cycleStatus: 'OPEN' | 'CLOSED';
  paymentStatus: 'EMPTY' | 'UNPAID' | 'PARTIAL' | 'PAID';
  openBalance: string;
}

export interface CardDto {
  id: string;
  walletId: string;
  name: string;
  creditLimit: string;
  closingDay: number;
  dueDay: number;
  version: number;
  usedLimit: string;
  availableLimit: string;
  overLimit: boolean;
  configurationEffectiveFrom: string | null;
  currentCycle: CardCycleSummaryDto;
}

export interface CardInvoiceDto {
  id: string | null;
  closingMonth: string;
  dueMonth: string;
  closingDate: string;
  dueDate: string;
  cycleStatus: 'OPEN' | 'CLOSED';
  paymentStatus: 'EMPTY' | 'UNPAID' | 'PARTIAL' | 'PAID';
  confirmedTotal: string;
  openBalance: string;
  overdue: boolean;
}

export interface CardInvoicePurchaseDto {
  id: string;
  description: string;
  amount: string;
  purchaseDate: string;
  goalCode: string;
  categoryId: string | null;
  subcategoryId: string | null;
  version: number;
  purchaseGroupId: string | null;
  installmentNumber: number;
  installments: number;
}

export interface CardInvoicePaymentDto {
  id: string;
  invoiceId: string;
  accountId: string;
  amount: string;
  effectiveDate: string;
  reversed: boolean;
  reversedEffectiveDate: string | null;
}

export interface CardInvoiceDetailDto {
  invoice: CardInvoiceDto;
  purchases: CardInvoicePurchaseDto[];
  payments: CardInvoicePaymentDto[];
}

export interface CardForecastDto {
  forecastId: string;
  seriesId: string;
  index: number;
  purchaseDate: string;
  amount: string;
  closingMonth: string;
  dueDate: string;
  dueMonth: string;
  goalCode: string;
  status: 'PREDICTED';
}

export interface CardDetailDto extends CardDto {
  invoices: CardInvoiceDetailDto[];
  forecasts: CardForecastDto[];
}

export interface CardConfigPreviewDto {
  effectiveFrom: string;
  firstClosingDate: string;
  firstDueDate: string;
}

export interface CardPurchaseDto {
  id: string;
  cardId: string;
  invoiceId: string;
  description: string;
  amount: string;
  purchaseDate: string;
  closingMonth: string;
  closingDate: string;
  dueDate: string;
  goalCode: string;
  categoryId: string | null;
  subcategoryId: string | null;
  version: number;
  purchaseGroupId: string;
  installmentNumber: number;
  installments: number;
}

export interface MonthlyOverviewGoalDto {
  code: BudgetTargetCode;
  percentage: string;
  budgeted: string;
  confirmedSpending: string;
  projectedAdditional: string;
  difference: string;
}

export interface MonthlyOverviewAccountDto {
  id: string;
  name: string;
  status: 'ACTIVE' | 'ARCHIVED';
  balance: string;
}

export interface MonthlyOverviewDto {
  month: string;
  plannedIncome: string;
  plannedCashExpense: string;
  openCashExpense: string;
  plannedInvoicesConfirmed: string;
  plannedInvoicesProjected: string;
  openInvoices: string;
  plannedExpenseConfirmed: string;
  plannedExpenseWithProjections: string;
  asOfDate: string;
  cashReceived: string;
  cashPaid: string;
  transfersIn: string;
  transfersOut: string;
  openingFlows: string;
  balanceTotal: string;
  accounts: MonthlyOverviewAccountDto[];
  targetVersion: number;
  goals: MonthlyOverviewGoalDto[];
}

export interface MonthlyOverviewItemDto {
  id: string;
  kind: 'CASH_TRANSACTION' | 'CASH_SERIES_FORECAST' | 'CARD_INVOICE';
  date: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  confirmedAmount: string;
  projectedAdditional: string;
  openAmount: string;
  detailPath: string;
}

export type MonthlyOverviewPageDto = ApiPage<MonthlyOverviewItemDto>;
