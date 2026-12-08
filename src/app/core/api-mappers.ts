import { ApiError, BudgetTargetCode } from './api-types';

export const GOAL_CODES: readonly BudgetTargetCode[] = [
  'FIXED_COSTS',
  'COMFORT',
  'GOALS',
  'PLEASURES',
  'KNOWLEDGE',
  'FINANCIAL_FREEDOM',
] as const;

/** Converte string decimal ("123.45" / "-45.10") para centavos inteiros sem deriva de ponto flutuante. */
export function decimalToCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Math.round(value * 100);
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const negative = trimmed.startsWith('-');
  const unsigned = trimmed.replace(/^[+-]/, '');
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const whole = Number.parseInt(intPart || '0', 10);
  const centsStr = (fracPart + '00').slice(0, 2);
  const frac = Number.parseInt(centsStr, 10);
  if (!Number.isFinite(whole) || !Number.isFinite(frac)) return 0;
  const total = whole * 100 + frac;
  return negative ? -total : total;
}

/** Converte centavos inteiros para string decimal BRL ("123.45" / "-45.10"). */
export function centsToDecimal(cents: number): string {
  const rounded = Math.round(cents);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

export function goalIndexToCode(index: number | string | null | undefined): BudgetTargetCode | null {
  if (index === null || index === undefined || index === '') return null;
  const idx = Number(index);
  return Number.isInteger(idx) && idx >= 0 && idx < GOAL_CODES.length ? GOAL_CODES[idx] : null;
}

export function goalCodeToIndex(code: string | null | undefined): number | null {
  if (!code) return null;
  const idx = GOAL_CODES.indexOf(code as BudgetTargetCode);
  return idx >= 0 ? idx : null;
}

export function strongEtag(etagHeader?: string | null, version?: number | null): string {
  if (etagHeader && etagHeader.trim()) return etagHeader.trim();
  return `"${version ?? 0}"`;
}

/** Retorna a data local (AAAA-MM-DD) no fuso IANA da carteira. */
export function todayInZone(zoneId = 'America/Sao_Paulo', now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: zoneId,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    /* fallback abaixo */
  }
  return now.toISOString().slice(0, 10);
}

export function currentMonthInZone(zoneId = 'America/Sao_Paulo', now = new Date()): string {
  return todayInZone(zoneId, now).slice(0, 7);
}

export function lastDayOfMonth(period: string): string {
  const year = Number(period.slice(0, 4));
  const month = Number(period.slice(5, 7));
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${period}-${String(last).padStart(2, '0')}`;
}

/** Deriva um nome legivel a partir do e-mail quando o backend nao armazena nome de perfil. */
export function displayNameFromEmail(email: string): string {
  const local = (email.split('@')[0] ?? '').trim();
  if (!local) return 'Usuário';
  return local
    .split(/[._+-]+/)
    .filter(Boolean)
    .map((part) => part[0].toLocaleUpperCase('pt-BR') + part.slice(1))
    .join(' ');
}

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'E-mail ou senha inválidos.',
  INVALID_PASSWORD: 'A senha deve ter entre 12 e 72 bytes.',
  EMAIL_ALREADY_REGISTERED: 'Este e-mail já está cadastrado.',
  LOGIN_RATE_LIMITED: 'Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.',
  UNAUTHENTICATED: 'Sua sessão expirou. Faça login novamente.',
  INVALID_REFRESH: 'Sua sessão expirou. Faça login novamente.',
  REFRESH_REUSED: 'Sessão encerrada por segurança. Faça login novamente.',
  CSRF_INVALID: 'Falha de validação de segurança (CSRF). Tente novamente.',
  OWNER_REQUIRED: 'Apenas o administrador (dono) da carteira pode executar esta ação.',
  WALLET_NOT_FOUND: 'Carteira não encontrada ou sem permissão de acesso.',
  WALLET_ARCHIVED: 'Esta carteira está arquivada e não aceita alterações.',
  VERSION_CONFLICT: 'Os dados foram atualizados em outra sessão. Recarregue e tente novamente.',
  INVALID_VERSION: 'Versão do recurso inválida para atualização.',
  IDEMPOTENCY_KEY_CONFLICT: 'Conflito de chave de idempotência. Tente enviar novamente.',
  CATEGORY_EXISTS: 'Já existe uma categoria com esse nome na carteira.',
  SUBCATEGORY_EXISTS: 'Já existe uma subcategoria com esse nome nesta categoria.',
  CATEGORY_ARCHIVED: 'Esta categoria está arquivada.',
  SUBCATEGORY_ARCHIVED: 'Esta subcategoria está arquivada.',
  CATEGORY_UNAVAILABLE: 'Selecione apenas categorias ativas desta carteira.',
  SAME_WALLET_IMPORT: 'Não é possível importar um link gerado pela mesma carteira.',
  EXPORT_UNAVAILABLE: 'Link de categorias inválido, expirado ou revogado.',
  INVALID_EXPORT_TOKEN: 'Informe um link ou token válido de exportação de categorias.',
  INVALID_EXPORT: 'Selecione ao menos uma categoria ativa para exportar.',
  USER_NOT_FOUND: 'Apenas usuários já cadastrados no Órbita podem ser adicionados por e-mail.',
  MEMBER_EXISTS: 'Este usuário já faz parte da carteira.',
  MEMBER_NOT_FOUND: 'Membro não encontrado na carteira.',
  OWNER_CANNOT_BE_REMOVED: 'O dono da carteira não pode ser removido.',
  INVALID_TARGETS: 'Distribua exatamente 100% entre as seis metas.',
  ACCOUNT_NOT_FOUND: 'Conta bancária não encontrada.',
  ACCOUNT_ARCHIVED: 'A conta bancária selecionada está arquivada.',
  ACCOUNT_BALANCE_NOT_ZERO: 'A conta precisa ter saldo atual igual a R$ 0,00 para ser arquivada.',
  INVALID_OPENING_DATE: 'A data de abertura da conta não pode ser futura.',
  EFFECT_BEFORE_OPENING: 'A data efetiva não pode ser anterior à abertura das contas envolvidas.',
  INVALID_TRANSFER_ACCOUNTS: 'Escolha contas ativas e diferentes para origem e destino.',
  INVALID_EFFECTIVE_DATE: 'A data efetiva deve estar entre a abertura da conta e a data de hoje.',
  TRANSFER_ALREADY_REVERSED: 'Esta transferência já foi estornada.',
  INVALID_REVERSAL_DATE: 'A data do estorno deve estar entre a data original e hoje.',
  GOAL_REQUIRED: 'Selecione uma meta vinculada para despesas.',
  INVALID_CLASSIFICATION: 'Categoria ou subcategoria inválida para esta carteira.',
  ACCOUNT_UNAVAILABLE: 'Selecione uma conta bancária ativa da carteira.',
  INVALID_SETTLEMENT_AMOUNT: 'O valor da confirmação deve ser positivo e respeitar o saldo em aberto.',
  INVALID_SETTLEMENT_DATE: 'A data de confirmação deve estar entre a abertura da conta e hoje (não pode ser futura).',
  SETTLEMENTS_EXCEED_AMOUNT: 'O novo valor não pode ser menor que o total já pago/recebido.',
  INVALID_CANCELLATION_DATE: 'A data de cancelamento não pode anteceder baixas ativas nem ser futura.',
  INVALID_BATCH: 'Não foi possível confirmar o lote selecionado.',
  INVALID_SERIES: 'Verifique os parâmetros de parcelamento, recorrência ou data futura.',
  OCCURRENCE_PROTECTED: 'Esta ocorrência já foi materializada ou paga e não pode ser alterada pela série.',
  OCCURRENCE_UNAVAILABLE: 'Esta parcela já foi cancelada.',
  CARD_NOT_FOUND: 'Cartão não encontrado.',
  INVALID_CARD: 'Verifique nome, limite e dias de fechamento e vencimento do cartão.',
  INVALID_CARD_CYCLE: 'Informe dias de fechamento e vencimento entre 1 e 31.',
  INVOICE_HAS_PAYMENTS: 'Não é permitido alterar compras em fatura que já possui pagamentos registrados.',
  PAYMENT_EXCEEDS_BALANCE: 'O valor do pagamento excede o saldo em aberto da fatura.',
  INVALID_PAYMENT_DATE: 'A data do pagamento deve estar entre a abertura da conta e hoje.',
  INVALID_ALLOCATION: 'Informe um mês de fatura diferente do atual e um motivo válido.',
};

export function translateApiError(
  err: unknown,
  fallback = 'Não foi possível concluir a operação na API.',
): string {
  if (err instanceof ApiError) {
    if (err.code && ERROR_MESSAGES[err.code]) return ERROR_MESSAGES[err.code];
    if (err.detail) return err.detail;
    return fallback;
  }
  if (err && typeof err === 'object') {
    const candidate = err as { code?: string; detail?: string; message?: string };
    if (candidate.code && ERROR_MESSAGES[candidate.code]) return ERROR_MESSAGES[candidate.code];
    if (candidate.detail) return candidate.detail;
  }
  return fallback;
}
