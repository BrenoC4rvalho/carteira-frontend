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
}

export interface Category {
  id: string;
  name: string;
  subs: string[];
}

export interface Member {
  id: string;
  name: string;
  role: Role;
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
  goal: number | null;
  mode: TxMode;
  part?: string;
  count?: number;
  frequency?: number | null;
  series?: string;
  raiseDate?: string;
  raiseAmount?: number;
}

export interface CardPurchase {
  id: string;
  title: string;
  amount: number;
  date: string;
  month: string;
  cat: string;
  sub?: string;
  goal: number;
  part?: string;
}

export interface CardPayment {
  id: string;
  month: string;
  amount: number;
  account: string;
  date: string;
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
}

export interface Profile {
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
