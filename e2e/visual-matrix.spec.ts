import { expect, test } from '@playwright/test';
import { login } from './helpers';

test.describe('Matriz visual, 360 px, teclado e fluxos complementares (Spec 06)', () => {
  test('layout em 360 px sem overflow horizontal em todas as telas e modais roláveis', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });

    for (const publicRoute of ['/login', '/cadastro']) {
      await page.goto(publicRoute);
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, `overflow em ${publicRoute} (360 px)`).toBe(false);
    }

    await login(page, '/visao-geral');
    const routes = [
      '/visao-geral',
      '/movimentacoes',
      '/cartoes',
      '/cartoes/purple',
      '/contas',
      '/configuracoes',
      '/perfil',
    ];
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, `overflow em ${route} (360 px)`).toBe(false);
    }

    // Modal longo (Saída recorrente com alerta de reajuste) em 360x640 deve rolar até o botão final sem cortar
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/movimentacoes');
    await page.getByRole('button', { name: 'Nova movimentação' }).click();
    const dlg = page.getByRole('dialog', { name: 'Nova movimentação' });
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Frequência da movimentação').selectOption('repeat');
    await dlg.getByLabel('Alerta de reajuste de preço').check();
    const submit = dlg.getByRole('button', { name: 'Criar movimentação' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    const dlgOverflow = await dlg.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(dlgOverflow).toBe(false);
  });

  test('diálogos suportam navegação com teclado (Tab / Escape) e restauram foco', async ({ page }) => {
    await login(page, '/contas');
    const transferBtn = page.getByRole('button', { name: 'Nova transferência' });
    await transferBtn.focus();
    await page.keyboard.press('Enter');
    const dlg = page.getByRole('dialog', { name: 'Nova transferência' });
    await expect(dlg).toBeVisible();

    // Tab avança pelos controles internos do diálogo
    await page.keyboard.press('Tab');
    const focusedInside = await dlg.evaluate((el) => el.contains(document.activeElement));
    expect(focusedInside).toBe(true);

    // Escape fecha e restaura foco ao botão de origem
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
    await expect(transferBtn).toBeFocused();
  });

  test('recorrência valida reajuste e permite escolher escopo ao editar série', async ({ page }) => {
    await login(page, '/movimentacoes');
    await page.getByRole('button', { name: 'Editar Aluguel do apartamento' }).click();
    const dlg = page.getByRole('dialog', { name: 'Editar movimentação' });
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Valor (R$)').fill('2200');
    await dlg.getByRole('button', { name: 'Salvar alterações' }).click();

    const scopeDlg = page.getByRole('dialog', { name: 'Editar recorrência' });
    await expect(scopeDlg).toBeVisible();
    await scopeDlg.getByLabel('Aplicar alterações').selectOption('future');
    await scopeDlg.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#toast')).toHaveText('Movimentação atualizada.');
    await expect(page.getByText('R$ 2.200,00')).toBeVisible();
  });

  test('exportação e importação de categorias via link entre carteiras', async ({ page }) => {
    await login(page, '/configuracoes');
    await page.locator('summary[aria-label="Opções de categorias"]').click();
    await page.getByRole('button', { name: 'Gerar link de exportação' }).click();
    const expDlg = page.getByRole('dialog', { name: 'Exportar categorias via link' });
    const link = await expDlg.locator('#category-link').inputValue();
    expect(link).toContain('#categorias=');
    await expDlg.getByRole('button', { name: 'Fechar janela' }).click();

    await page.locator('summary[aria-label="Opções de categorias"]').click();
    await page.getByRole('button', { name: 'Importar via link' }).click();
    const impDlg = page.getByRole('dialog', { name: 'Importar categorias via link' });
    await impDlg.getByLabel('Link de categorias').fill('https://invalido');
    await impDlg.getByRole('button', { name: 'Importar categorias' }).click();
    await expect(impDlg.getByText(/Link de categorias inválido/)).toBeVisible();

    await impDlg.getByLabel('Link de categorias').fill(link);
    await impDlg.getByRole('button', { name: 'Importar categorias' }).click();
    await expect(page.locator('#toast')).toContainText('Estrutura importada');
  });
});
