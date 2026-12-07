import { expect, test } from '@playwright/test';
import { login, openFilters } from './helpers';

test.describe('Movimentações', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('lista dezembro com totais de fixtures e sem overflow horizontal', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Extrato · Dezembro de 2026' })).toBeVisible();
    await expect(page.locator('.tx')).toHaveCount(11);
    await expect(page.getByTestId('total-in')).toContainText('7.700,00');
    await expect(page.getByTestId('total-out')).toContainText('5.056,70');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test('troca de mês altera a lista e limpa a seleção', async ({ page }) => {
    await page.getByLabel('Selecionar Internet residencial').check();
    await expect(page.getByRole('button', { name: 'Pagar selecionadas (1)' })).toBeEnabled();
    await page.getByRole('button', { name: 'Próximo mês' }).click();
    await expect(page.getByRole('heading', { name: 'Extrato · Janeiro de 2027' })).toBeVisible();
    await expect(page.locator('.tx')).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Pagar selecionadas' })).toBeDisabled();
    await expect(page.getByRole('button', { name: /^Filtros \(1\)/ })).toBeVisible();
  });

  test('combina filtros, mostra vazio e limpa', async ({ page }) => {
    let dlg = await openFilters(page);
    await dlg.getByLabel('Tipo').selectOption('in');
    await dlg.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.locator('.tx')).toHaveCount(2);
    await expect(page.getByTestId('total-out')).toContainText('0,00');
    await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeFocused();

    dlg = await openFilters(page);
    await dlg.getByLabel('Status').selectOption('pending');
    await dlg.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.locator('.tx')).toHaveCount(1);
    await expect(page.getByText('Projeto freelance')).toBeVisible();

    dlg = await openFilters(page);
    await dlg.getByLabel('Buscar').fill('zzzz');
    await dlg.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.getByText('Nenhuma movimentação encontrada.')).toBeVisible();

    dlg = await openFilters(page);
    await dlg.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page.locator('.tx')).toHaveCount(11);
    await expect(page.getByRole('button', { name: 'Filtros', exact: true })).toBeVisible();
  });

  test('seleção em lote paga e atualiza o status', async ({ page }) => {
    await page.getByLabel('Selecionar todas as movimentações visíveis').check();
    const pay = page.getByRole('button', { name: /^Pagar selecionadas \(/ });
    await expect(pay).toBeEnabled();
    await pay.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('#toast')).toContainText('movimentações confirmadas');
    await expect(page.getByRole('button', { name: 'Pagar selecionadas' })).toBeDisabled();
  });

  test('transferência não é oferecida em Movimentações', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova movimentação' }).first().click({ trial: true }).catch(() => undefined);
    await expect(page.getByRole('button', { name: 'Nova transferência' })).toHaveCount(0);
  });
});
