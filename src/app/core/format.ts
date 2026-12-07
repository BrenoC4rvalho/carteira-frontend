/** Data de referencia fixa para que fixtures e testes sejam reproduziveis. */
export const DEMO_DATE = '2026-12-06';
export const DEMO_MONTH = DEMO_DATE.slice(0, 7);

export const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const MACROS = [
  'Custos Fixos', 'Conforto', 'Metas', 'Prazeres', 'Conhecimento', 'Liberdade Financeira',
];
export const TYPE_LABELS = { out: 'Saída', in: 'Entrada', transfer: 'Transferência' } as const;
export const STATUS_LABELS = {
  paid: 'Pago', pending: 'Pendente', late: 'Atrasado', partial: 'Parcial',
} as const;

const moneyFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** Formata centavos em BRL. */
export const money = (cents: number): string => moneyFormat.format(cents / 100);
export const toCents = (value: string | number): number => Math.round(Number(value) * 100);
export const formatDate = (value?: string | null): string =>
  value ? value.split('-').reverse().join('/') : '—';
export const nameMonth = (value: string): string =>
  MONTH_NAMES[Number(value.slice(5, 7)) - 1] + ' de ' + value.slice(0, 4);

export const shiftMonth = (value: string, offset: number): string =>
  new Date(Date.UTC(+value.slice(0, 4), Number(value.slice(5, 7)) - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);

export const onMonth = (period: string, day: number): string => {
  const last = new Date(Date.UTC(+period.slice(0, 4), +period.slice(5, 7), 0)).getUTCDate();
  return period + '-' + String(Math.min(day, last)).padStart(2, '0');
};
export const addMonths = (value: string, offset: number): string =>
  onMonth(shiftMonth(value.slice(0, 7), offset), +value.slice(8, 10));

export const sum = (items: number[]): number => items.reduce((total, value) => total + value, 0);
export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toLocaleUpperCase('pt-BR');
