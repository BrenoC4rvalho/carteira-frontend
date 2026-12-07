import { Category, Transaction, TxMode, TxType, Wallet } from './models';
import { DEMO_MONTH, shiftMonth, toCents } from './format';

type TxExtra = Partial<Transaction>;

function tx(
  id: string, type: TxType, title: string, amount: number, due: string, account: string,
  cat: string, goal: number | null, paid = false, extra: TxExtra = {},
): Transaction {
  return {
    id, type, title, amount: toCents(amount), due, account, cat, goal,
    paidAt: paid ? due : null, mode: 'single' as TxMode, ...extra,
  };
}

/** Fixtures deterministicas (meses distintos, categorias com/sem subcategorias, pendentes e liquidados). */
export function seedWallets(): Wallet[] {
  const categories: Category[] = (
    [
      ['home', 'Moradia', ['Aluguel', 'Energia e água']],
      ['shop', 'Supermercado', ['Compras da semana']],
      ['trans', 'Transporte', ['Combustível', 'Aplicativos']],
      ['sub', 'Assinaturas', ['Streaming', 'Telefonia']],
      ['fun', 'Lazer', ['Restaurantes', 'Cinema']],
      ['edu', 'Conhecimento', ['Cursos', 'Livros']],
      ['health', 'Saúde', ['Plano de saúde', 'Farmácia']],
      ['income', 'Renda', ['Salário', 'Freelance']],
      ['reserve', 'Reserva', []],
    ] as [string, string, string[]][]
  ).map(([id, name, subs]) => ({ id, name, subs }));

  const history = ([[5100, 3090], [5700, 4260], [6200, 3790], [5500, 4290], [6990, 4360]] as const).flatMap(
    ([income, out], index) => {
      const period = shiftMonth(DEMO_MONTH, index - 5);
      return [
        tx('hist-in' + index, 'in', 'Receitas do mês', income, period + '-04', 'nub', 'income', null, true),
        tx('hist-out' + index, 'out', 'Despesas do mês', out, period + '-20', 'nub', 'home', 0, true),
      ];
    },
  );

  const personal: Wallet = {
    id: 'personal', name: 'Carteira pessoal', role: 'Admin', goals: [45, 15, 10, 10, 5, 15], categories,
    accounts: [
      { id: 'nub', name: 'Nubank', kind: 'Corrente', initial: toCents(4472.8) },
      { id: 'itau', name: 'Itaú', kind: 'Corrente', initial: toCents(2150) },
      { id: 'inter', name: 'Inter', kind: 'Poupança', initial: toCents(5100) },
    ],
    members: [
      { id: 'me', name: 'Rafael Costa', role: 'Admin' },
      { id: 'lia', name: 'Mariana Lima', role: 'Membro' },
    ],
    tx: [
      tx('salary', 'in', 'Salário · dezembro', 6250, '2026-12-04', 'nub', 'income', null, true, { sub: 'Salário' }),
      tx('freela', 'in', 'Projeto freelance', 1450, '2026-12-16', 'itau', 'income', null, false, { sub: 'Freelance' }),
      tx('rent', 'out', 'Aluguel do apartamento', 2100, '2026-12-05', 'nub', 'home', 0, true, { mode: 'repeat', series: 'rent', frequency: 1, sub: 'Aluguel' }),
      tx('rent-jan', 'out', 'Aluguel do apartamento', 2100, '2027-01-05', 'nub', 'home', 0, false, { mode: 'repeat', series: 'rent', frequency: 1, sub: 'Aluguel' }),
      tx('market', 'out', 'Compras do mês', 434.9, '2026-12-05', 'itau', 'shop', 1, true, { sub: 'Compras da semana' }),
      tx('health', 'out', 'Plano de saúde', 328.5, '2026-12-02', 'nub', 'health', 0, false, { sub: 'Plano de saúde' }),
      tx('internet', 'out', 'Internet residencial', 119.9, '2026-12-12', 'nub', 'sub', 0),
      tx('stream', 'out', 'Plano X', 20, '2026-12-12', 'nub', 'sub', 3, false, { mode: 'repeat', series: 'stream', frequency: 1, raiseDate: '2027-01-12', raiseAmount: toCents(100), sub: 'Streaming' }),
      tx('stream-jan', 'out', 'Plano X', 100, '2027-01-12', 'nub', 'sub', 3, false, { mode: 'repeat', series: 'stream', frequency: 1, raiseDate: '2027-01-12', raiseAmount: toCents(100), sub: 'Streaming' }),
      tx('course', 'out', 'Curso de inglês', 410, '2026-12-18', 'itau', 'edu', 4, false, { sub: 'Cursos' }),
      tx('transfer', 'transfer', 'Reserva de emergência', 650, '2026-12-05', 'nub', '', null, true, { destination: 'inter' }),
      ...history,
    ],
    cards: [
      {
        id: 'purple', name: 'Nubank Ultravioleta', brand: 'Mastercard', digits: '4829',
        limit: toCents(8000), closing: 5, due: 12, account: 'nub',
        purchases: [
          { id: 'p1', title: 'Compras no supermercado', amount: toCents(386.2), date: '2026-11-27', month: DEMO_MONTH, cat: 'shop', sub: 'Compras da semana', goal: 1 },
          { id: 'p2', title: 'Passagens aéreas', amount: toCents(415), date: '2026-11-23', month: DEMO_MONTH, cat: 'fun', goal: 3, part: '2/4' },
          { id: 'p3', title: 'Posto Avenida', amount: toCents(198.8), date: '2026-12-02', month: DEMO_MONTH, cat: 'trans', sub: 'Combustível', goal: 0 },
          { id: 'p4', title: 'Livraria da Vila', amount: toCents(129.9), date: '2026-12-08', month: '2027-01', cat: 'edu', sub: 'Livros', goal: 4 },
          { id: 'p5', title: 'Compras da semana', amount: toCents(285), date: '2026-11-02', month: '2026-11', cat: 'shop', goal: 1 },
        ],
        payments: [
          { id: 'cp0', month: DEMO_MONTH, amount: toCents(400), account: 'nub', date: '2026-12-05' },
          { id: 'cp1', month: '2026-11', amount: toCents(285), account: 'nub', date: '2026-11-11' },
        ],
      },
      {
        id: 'gold', name: 'Itaú Platinum', brand: 'Visa', digits: '7156',
        limit: toCents(5000), closing: 10, due: 18, account: 'itau',
        purchases: [
          { id: 'p6', title: 'Farmácia São Paulo', amount: toCents(178.5), date: '2026-11-30', month: DEMO_MONTH, cat: 'health', sub: 'Farmácia', goal: 0 },
          { id: 'p7', title: 'Restaurante Manacá', amount: toCents(284.9), date: '2026-12-04', month: DEMO_MONTH, cat: 'fun', goal: 3 },
          { id: 'p8', title: 'Academia do bairro', amount: toCents(180), date: '2026-12-02', month: DEMO_MONTH, cat: 'health', goal: 1 },
        ],
        payments: [],
      },
    ],
  };

  const shared: Wallet = {
    id: 'shared', name: 'Casa compartilhada', role: 'Membro', goals: [0, 0, 0, 0, 0, 100],
    accounts: [
      { id: 'casa', name: 'Conta da casa', kind: 'Corrente', initial: toCents(1850.25) },
      { id: 'cash', name: 'Caixa da casa', kind: 'Dinheiro', initial: toCents(350) },
    ],
    categories: [
      { id: 'school', name: 'Escola', subs: ['Material escolar'] },
      { id: 'fair', name: 'Feira', subs: ['Hortifruti'] },
      { id: 'share', name: 'Contribuições', subs: [] },
    ],
    members: [
      { id: 'lia', name: 'Mariana Lima', role: 'Admin' },
      { id: 'me', name: 'Rafael Costa', role: 'Membro' },
    ],
    cards: [],
    tx: [
      tx('share-1', 'in', 'Contribuição mensal', 2300, '2026-12-04', 'casa', 'share', null, true),
      tx('share-2', 'out', 'Material escolar', 215, '2026-12-08', 'casa', 'school', 0),
    ],
  };
  return [personal, shared];
}
