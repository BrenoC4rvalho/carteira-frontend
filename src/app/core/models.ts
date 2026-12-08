export type TxType = 'out' | 'in' | 'transfer';
export type TxMode = 'single' | 'installment' | 'repeat';
export type TxStatus = 'paid' | 'pending' | 'late' | 'partial';
export type Role = 'Admin' | 'Membro';

export interface Account {
  id: string;
  name: string;
  kind: string;
  /** centavos */
  initial: number;
  openingDate?: string;
  /** centavos (modo integrado) */
  currentBalance?: number;
  negativeBalance?: boolean;
  status?: 'ACTIVE' | 'ARCHIVED';
  version?: number;
  etag?: string;
}

export interface SubcategoryItem {
  id: string;
  name: string;
  version: number;
  etag?: string;
}

export interface Category {
  id: string;
  name: string;
  subs: string[];
  subItems?: SubcategoryItem[];
  version?: number;
  etag?: string;
}

export interface Member {
  id: string;
  name: string;
  role: Role;
  email?: string;
}

export interface Transaction {
  id: string;
  type: TxType;
  title: string;
  /** centavos */
  amount: number;
  due: string;
  paidAt: string | null;
  account: string;
  destination?: string;
  cat: string;
  sub?: string;
  subId?: string | null;
  goal: number | null;
  mode: TxMode;
  part?: string;
  count?: number;
  frequency?: number | null;
  series?: string;
  raiseDate?: string;
  raiseAmount?: number;
  /** metadados do modo integrado */
  statusCode?: 'PENDING' | 'PARTIAL' | 'SETTLED' | 'CANCELLED';
  settledAmount?: number;
  remainingAmount?: number;
  overdue?: boolean;
  projected?: boolean;
  occurrenceIndex?: number;
  seriesVersion?: number;
  seriesEtag?: string;
  version?: number;
  etag?: string;
  reversed?: boolean;
  reversalDate?: string | null;
}

export interface CardPurchase {
  id: string;
  title: string;
  amount: number;
  date: string;
  month: string;
  closingMonth?: string;
  cat: string;
  sub?: string;
  subId?: string | null;
  goal: number;
  part?: string;
  version?: number;
  etag?: string;
}

export interface CardPayment {
  id: string;
  month: string;
  amount: number;
  account: string;
  date: string;
  reversed?: boolean;
}

export interface CreditCard {
  id: string;
  name: string;
  brand: string;
  digits: string;
  limit: number;
  closing: number;
  due: number;
  account: string;
  purchases: CardPurchase[];
  payments: CardPayment[];
  usedLimit?: number;
  availableLimit?: number;
  overLimit?: boolean;
  configurationEffectiveFrom?: string | null;
  version?: number;
  etag?: string;
  invoicesByClosing?: Record<string, Invoice>;
  invoicesByDue?: Record<string, Invoice>;
}

export interface PriceAlertItem {
  id: string;
  seriesId: string;
  title: string;
  amount: number;
  raiseAmount: number;
  raiseDate: string;
}

export interface Wallet {
  id: string;
  name: string;
  role: Role;
  goals: number[];
  categories: Category[];
  accounts: Account[];
  members: Member[];
  tx: Transaction[];
  cards: CreditCard[];
  ownerId?: string;
  zoneId?: string;
  version?: number;
  etag?: string;
  totalBalance?: number;
  goalsVersion?: number;
  goalsEtag?: string;
  alerts?: PriceAlertItem[];
}

export interface Profile {
  id?: string;
  name: string;
  email: string;
}

export interface Invoice {
  purchases: CardPurchase[];
  payments: CardPayment[];
  total: number;
  paid: number;
  open: number;
  due: string;
  close: string;
  label: string;
  closingMonth?: string;
  dueMonth?: string;
  cycleStatus?: 'OPEN' | 'CLOSED';
  paymentStatus?: 'EMPTY' | 'UNPAID' | 'PARTIAL' | 'PAID';
  overdue?: boolean;
}

/** Linha exibida em Movimentacoes: movimentacao ou fatura consolidada. */
export interface TxRow extends Transaction {
  card?: string;
  bill?: Invoice;
}

export interface TxFilters {
  search?: string;
  status?: string;
  type?: string;
  account?: string;
  goal?: string;
}
