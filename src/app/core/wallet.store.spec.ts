import { TestBed } from '@angular/core/testing';
import { WalletStore } from './wallet.store';
import { AccountsService } from '../features/accounts/accounts.service';
import { SettingsService } from '../features/settings/settings.service';
import { DEMO_MONTH } from './format';

describe('Domínio simulado (WalletStore, Contas e Configurações)', () => {
  let store: WalletStore;
  let accounts: AccountsService;
  let settings: SettingsService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.setItem('orbita-demo-explicit', '1');
    TestBed.configureTestingModule({});
    store = TestBed.inject(WalletStore);
    accounts = TestBed.inject(AccountsService);
    settings = TestBed.inject(SettingsService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('calcula saldo consolidado, entradas e saídas sem duplicar faturas', () => {
    expect(store.totalBalance()).toBe(2445290);
    const summary = store.summary(DEMO_MONTH);
    expect(summary.incoming).toBe(770000);
    expect(summary.outgoing).toBe(505670);
    expect(summary.predicted).toBe(2378110);
  });

  it('conserva o saldo total e os totais do mês ao registrar transferência válida', async () => {
    const before = store.totalBalance();
    const res = await accounts.saveTransfer({
      amount: 250,
      due: '2026-12-06',
      title: 'Transferência unit',
      account: 'nub',
      destination: 'itau',
      paid: true,
    });
    expect(res.ok).toBe(true);
    expect(store.totalBalance()).toBe(before);
    expect(store.summary(DEMO_MONTH).incoming).toBe(770000);
    expect(store.summary(DEMO_MONTH).outgoing).toBe(505670);
  });

  it('rejeita transferência para a mesma conta e metas com soma diferente de 100%', async () => {
    const same = await accounts.saveTransfer({
      amount: 100,
      due: '2026-12-06',
      title: 'Inválida',
      account: 'nub',
      destination: 'nub',
      paid: true,
    });
    expect(same.ok).toBe(false);

    const badGoals = await settings.saveGoals([50, 15, 10, 10, 5, 15]);
    expect(badGoals.ok).toBe(false);

    const okGoals = await settings.saveGoals([40, 20, 10, 10, 5, 15]);
    expect(okGoals.ok).toBe(true);
  });

  it('ignora subcategorias vazias ao salvar categoria', async () => {
    const res = await settings.saveCategory(
      { name: 'Pets', subs: ['Ração', '  ', 'Veterinário', ''] },
    );
    expect(res.ok).toBe(true);
    const saved = settings.categories().find((c) => c.name === 'Pets');
    expect(saved?.subs).toEqual(['Ração', 'Veterinário']);
  });
});
