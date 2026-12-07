import { expect, test } from '@playwright/test';
import { login } from './helpers';

test.describe('Contas bancárias e Transferências (Spec 04)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, '/contas');
  });

  test('exibe soma dos saldos e contas sem overflow horizontal', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Contas bancárias' })).toBeVisible();
    await expect(page.getByTestId('accounts-total')).toContainText('24.452,90');
    await expect(page.getByTestId('balance-nub')).toContainText('16.987,80');
    await expect(page.getByTestId('balance-itau')).toContainText('1.715,10');
    await expect(page.getByTestId('balance-inter')).toContainText('5.750,00');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test('cria, edita, exclui conta sem vínculo e bloqueia exclusão de conta vinculada', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova conta' }).click();
    const dlg = page.getByRole('dialog', { name: 'Nova conta' });
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Nome da conta').fill('XP Investimentos');
    await dlg.getByLabel('Tipo de conta').selectOption('Investimento');
    await dlg.getByLabel('Saldo inicial (R$)').fill('1000');
    await dlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Conta salva.');
    await expect(page.getByTestId('accounts-total')).toContainText('25.452,90');

    await page.getByRole('button', { name: 'Editar conta XP Investimentos' }).click();
    const editDlg = page.getByRole('dialog', { name: 'Editar conta' });
    await editDlg.getByLabel('Saldo inicial (R$)').fill('1500');
    await editDlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(page.getByTestId('accounts-total')).toContainText('25.952,90');

    await page.getByRole('button', { name: 'Excluir conta XP Investimentos' }).click();
    await page.getByRole('dialog', { name: 'Excluir conta' }).getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('#toast')).toHaveText('Conta excluída.');
    await expect(page.getByTestId('accounts-total')).toContainText('24.452,90');

    await page.getByRole('button', { name: 'Excluir conta Nubank' }).click();
    const delNub = page.getByRole('dialog', { name: 'Excluir conta' });
    await delNub.getByRole('button', { name: 'Confirmar' }).click();
    await expect(delNub.getByText('Esta conta possui vínculos com movimentações ou cartões.')).toBeVisible();
  });

  test('rejeita mesma conta ou valor inválido e preserva saldos ao cancelar', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova transferência' }).click();
    const dlg = page.getByRole('dialog', { name: 'Nova transferência' });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'Saída' })).toHaveCount(0);

    await dlg.getByLabel('Valor (R$)').fill('200');
    await dlg.getByLabel('Descrição').fill('Teste mesma conta');
    await dlg.getByLabel('Conta de origem').selectOption('nub');
    await dlg.getByLabel('Conta de destino').selectOption('nub');
    await dlg.getByRole('button', { name: 'Criar transferência' }).click();
    await expect(dlg.getByText('Escolha contas diferentes para origem e destino.')).toBeVisible();

    await dlg.getByLabel('Conta de destino').selectOption('itau');
    await dlg.getByLabel('Valor (R$)').fill('0');
    await dlg.getByRole('button', { name: 'Criar transferência' }).click();
    await expect(dlg.getByText('Corrija os campos destacados.')).toBeVisible();

    await dlg.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.getByTestId('balance-nub')).toContainText('16.987,80');
    await expect(page.getByTestId('balance-itau')).toContainText('1.715,10');
    await expect(page.getByTestId('accounts-total')).toContainText('24.452,90');
  });

  test('transferência válida debita origem, credita destino, conserva soma e totais do mês', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova transferência' }).click();
    const dlg = page.getByRole('dialog', { name: 'Nova transferência' });
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Valor (R$)').fill('300');
    await dlg.getByLabel('Descrição').fill('Aporte Itaú');
    await dlg.getByLabel('Conta de origem').selectOption('nub');
    await dlg.getByLabel('Conta de destino').selectOption('itau');
    await dlg.getByRole('button', { name: 'Criar transferência' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Movimentação criada.');

    await expect(page.getByTestId('balance-nub')).toContainText('16.687,80');
    await expect(page.getByTestId('balance-itau')).toContainText('2.015,10');
    await expect(page.getByTestId('accounts-total')).toContainText('24.452,90');

    await page.goto('/movimentacoes');
    await expect(page.getByText('Aporte Itaú')).toBeVisible();
    await expect(page.getByTestId('total-in')).toContainText('7.700,00');
    await expect(page.getByTestId('total-out')).toContainText('5.056,70');
  });

  test('exibe estado vazio orientativo quando há menos de duas contas', async ({ page }) => {
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('orbita-angular-v1') || 'null');
      if (raw) {
        raw.wallets[0].accounts = [raw.wallets[0].accounts[0]];
        raw.wallets[0].tx = [];
        raw.wallets[0].cards = [];
        localStorage.setItem('orbita-angular-v1', JSON.stringify(raw));
      } else {
        localStorage.setItem(
          'orbita-angular-v1',
          JSON.stringify({
            active: 'one',
            wallets: [
              {
                id: 'one',
                name: 'Carteira única',
                role: 'Admin',
                goals: [45, 15, 10, 10, 5, 15],
                categories: [],
                accounts: [{ id: 'nub', name: 'Nubank', kind: 'Corrente', initial: 10000 }],
                members: [{ id: 'me', name: 'Rafael Costa', role: 'Admin' }],
                tx: [],
                cards: [],
              },
            ],
          }),
        );
      }
    });
    await page.reload();
    await page.getByRole('button', { name: 'Nova transferência' }).click();
    const dlg = page.getByRole('dialog', { name: 'Nova transferência' });
    await expect(dlg.getByText('Cadastre ao menos duas contas bancárias para realizar uma transferência.')).toBeVisible();
    await dlg.getByRole('button', { name: 'Nova conta' }).click();
    await expect(page.getByRole('dialog', { name: 'Nova conta' })).toBeVisible();
  });
});
