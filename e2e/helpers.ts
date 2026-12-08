import { Page, expect } from '@playwright/test';

/** Entra na aplicacao em modo demonstracao explicito (?demo=1, fixtures deterministicas). */
export async function login(page: Page, path = '/movimentacoes'): Promise<void> {
  await page.goto('/login?demo=1');
  await page.getByLabel('E-mail').fill('demo@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha12345');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/visao-geral|movimentacoes|\/$/);
  if (path !== '/visao-geral') await page.goto(path);
}

export async function openFilters(page: Page) {
  await page.getByRole('button', { name: /^Filtros/ }).click();
  return page.getByRole('dialog');
}
