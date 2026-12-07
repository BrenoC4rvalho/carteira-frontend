import { expect, test } from '@playwright/test';
import { login } from './helpers';

test.describe('Formulários de Saída e Entrada', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await expect(page.locator('.tx')).toHaveCount(11);
  });

  const openNew = async (page: import('@playwright/test').Page) => {
    const trigger = page.getByRole('button', { name: 'Nova movimentação' });
    await trigger.click();
    const dlg = page.getByRole('dialog', { name: 'Nova movimentação' });
    await expect(dlg).toBeVisible();
    return { dlg, trigger };
  };

  test('abre com Saída e Entrada apenas, sem transferência', async ({ page }) => {
    const { dlg } = await openNew(page);
    await expect(dlg.getByRole('button', { name: 'Saída' })).toHaveAttribute('aria-pressed', 'true');
    await expect(dlg.getByRole('button', { name: 'Entrada' })).toHaveAttribute('aria-pressed', 'false');
    await expect(dlg.getByText('Transferência')).toHaveCount(0);
    await expect(dlg.getByLabel('Meta vinculada')).toBeVisible();
    await expect(dlg.getByLabel('Valor (R$)')).toBeVisible();
  });

  test('envio inválido sinaliza campos e mantém dados', async ({ page }) => {
    const { dlg } = await openNew(page);
    await dlg.getByLabel('Descrição').fill('Mercado teste');
    await dlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(dlg.getByText('Corrija os campos destacados.')).toBeVisible();
    await expect(dlg.getByLabel('Valor (R$)')).toHaveAttribute('aria-invalid', 'true');
    await expect(dlg.getByLabel('Meta vinculada')).toHaveAttribute('aria-invalid', 'true');
    await expect(dlg.getByLabel('Descrição')).toHaveValue('Mercado teste');
    await expect(page.locator('.tx')).toHaveCount(11);
  });

  test('cria Saída válida e atualiza lista e totais', async ({ page }) => {
    const { dlg } = await openNew(page);
    await dlg.getByLabel('Valor (R$)').fill('50');
    await dlg.getByLabel('Descrição').fill('Padaria e2e');
    await dlg.getByLabel(/^Categoria/).selectOption({ label: 'Supermercado' });
    await dlg.getByLabel('Meta vinculada').selectOption({ label: 'Conforto' });
    await dlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Movimentação criada.');
    await expect(page.locator('.tx')).toHaveCount(12);
    await expect(page.getByText('Padaria e2e')).toBeVisible();
    await expect(page.getByTestId('total-out')).toContainText('5.106,70');
  });

  test('Entrada salva sem meta, preserva campos comuns e limpa exclusivos ao alternar', async ({ page }) => {
    const { dlg } = await openNew(page);
    await dlg.getByLabel('Valor (R$)').fill('100');
    await dlg.getByLabel('Descrição').fill('Venda e2e');
    await dlg.getByLabel('Meta vinculada').selectOption({ label: 'Prazeres' });
    await dlg.getByRole('button', { name: 'Entrada' }).click();
    await expect(dlg.getByLabel('Meta vinculada')).toHaveCount(0);
    await expect(dlg.getByLabel('Valor (R$)')).toHaveValue('100');
    await expect(dlg.getByLabel('Descrição')).toHaveValue('Venda e2e');
    await dlg.getByLabel(/^Categoria/).selectOption({ label: 'Renda' });
    await dlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.getByText('Venda e2e')).toBeVisible();
    await expect(page.getByTestId('total-in')).toContainText('7.800,00');
    await page.getByRole('button', { name: 'Editar Venda e2e' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Entrada' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('dialog').getByLabel('Meta vinculada')).toHaveCount(0);
  });

  test('trocar categoria limpa subcategoria incompatível', async ({ page }) => {
    const { dlg } = await openNew(page);
    await dlg.getByLabel(/^Categoria/).selectOption({ label: 'Moradia' });
    await dlg.getByLabel('Subcategoria').selectOption('Aluguel');
    await dlg.getByLabel(/^Categoria/).selectOption({ label: 'Lazer' });
    await expect(dlg.getByLabel('Subcategoria')).toHaveValue('');
  });

  test('cancelar e Esc não gravam e devolvem o foco', async ({ page }) => {
    let { dlg, trigger } = await openNew(page);
    await dlg.getByLabel('Descrição').fill('Não gravar');
    await dlg.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dlg).toBeHidden();
    await expect(trigger).toBeFocused();
    ({ dlg, trigger } = await openNew(page));
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('.tx')).toHaveCount(11);
  });

  test('parcelada mostra prévia e o fim do formulário é alcançável', async ({ page }) => {
    const { dlg } = await openNew(page);
    await dlg.getByLabel('Frequência da movimentação').selectOption('installment');
    await dlg.getByLabel('Valor total (R$)').fill('100');
    await dlg.getByLabel('Quantidade de parcelas').fill('3');
    await expect(dlg.locator('#installment-preview')).toContainText('2 × R$ 33,33 + 1 × R$ 33,34'.replace('2 ×', '2 ×'));
    const submit = dlg.getByRole('button', { name: 'Criar movimentação' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
  });

  test('edita movimentação existente', async ({ page }) => {
    await page.getByRole('button', { name: 'Editar Internet residencial' }).click();
    const dlg = page.getByRole('dialog', { name: 'Editar movimentação' });
    await expect(dlg.getByLabel('Descrição')).toHaveValue('Internet residencial');
    await dlg.getByLabel('Valor (R$)').fill('129.9');
    await dlg.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('#toast')).toHaveText('Movimentação atualizada.');
    await expect(page.getByText('R$ 129,90')).toBeVisible();
  });
});
