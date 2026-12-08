import { Page, expect, test } from '@playwright/test';
import { login } from './helpers';

async function openSidebarIfMobile(page: Page): Promise<void> {
  const menuBtn = page.getByRole('button', { name: 'Abrir menu' });
  if (await menuBtn.isVisible()) {
    await menuBtn.click();
  }
}

test.describe('Demais telas e Autenticação (Spec 05)', () => {
  test('Visão geral, alerta de reajuste, gráfico, carteira e navegação completa', async ({ page }) => {
    await login(page, '/visao-geral');
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
    await expect(page.getByText('R$ 24.452,90')).toBeVisible();
    await expect(page.getByText('Reajuste no próximo mês')).toBeVisible();
    await expect(page.getByText(/Plano X passará/)).toBeVisible();
    await expect(page.getByText('5,3%')).toBeVisible();

    // Clicar em Nov no gráfico troca o período
    await page.getByRole('button', { name: /^Novembro de 2026/ }).click();
    await expect(page.getByLabel('Mês')).toHaveValue('11');

    // Trocar carteira para Casa compartilhada (Membro)
    await page.getByLabel('Carteira atual').selectOption('shared');
    await expect(page.getByText('Em 2 contas bancárias')).toBeVisible();

    // Percorrer itens visíveis do menu e checar ausência de overflow horizontal
    for (const [label, heading] of [
      ['Movimentações', 'Movimentações'],
      ['Cartões de crédito', 'Cartões de crédito'],
      ['Contas bancárias', 'Contas bancárias'],
      ['Configurações', 'Gestão da carteira'],
      ['Visão geral', 'Visão geral'],
    ] as const) {
      await openSidebarIfMobile(page);
      await page.locator('#sidebar .nav a', { hasText: label }).click();
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
    }
  });

  test('Cartões de crédito: detalhe da fatura, gráfico, filtros, mover compra e pagar fatura', async ({ page }) => {
    await login(page, '/cartoes');
    await expect(page.getByTestId('card-open-purple')).toContainText('600,00');
    await expect(page.getByTestId('card-open-gold')).toContainText('643,40');

    await page.locator('[data-card="purple"]').getByRole('link', { name: 'Ver detalhes' }).click();
    await expect(page.getByRole('heading', { name: 'Nubank Ultravioleta' })).toBeVisible();
    await expect(page.getByText('Paga parcialmente')).toBeVisible();
    await expect(page.locator('#purchase-rows tr')).toHaveCount(3);

    // Alternar para Gráfico e de volta para Resumo
    await page.getByRole('button', { name: 'Gráfico' }).click();
    await expect(page.getByRole('group', { name: 'Gastos por mês de fatura' })).toBeVisible();
    await page.getByRole('button', { name: 'Resumo' }).click();

    // Pesquisar sem acento e filtrar parceladas
    await page.getByPlaceholder('Pesquisar lançamentos').fill('aereas');
    await expect(page.locator('#purchase-rows tr')).toHaveCount(1);
    await page.getByPlaceholder('Pesquisar lançamentos').fill('');

    await page.getByRole('button', { name: /^Filtros/ }).click();
    const fDlg = page.getByRole('dialog', { name: 'Filtros de lançamentos' });
    await fDlg.getByLabel('Parcelamento').selectOption('installment');
    await fDlg.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.locator('#purchase-rows tr')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeVisible();

    await page.getByRole('button', { name: 'Filtros (1)' }).click();
    await fDlg.getByLabel('Parcelamento').selectOption('');
    await fDlg.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.locator('#purchase-rows tr')).toHaveCount(3);

    // Mover compra Posto Avenida para Janeiro de 2027
    await page.locator('summary[aria-label="Ações de Posto Avenida"]').click();
    await page.getByRole('button', { name: 'Mover para outra fatura' }).click();
    const mDlg = page.getByRole('dialog', { name: 'Mover para outra fatura' });
    await mDlg.getByRole('button', { name: 'Mover lançamento' }).click();
    await expect(page.locator('#toast')).toContainText('Compra movida para Janeiro de 2027.');
    await expect(page.locator('#purchase-rows tr')).toHaveCount(2);

    // Pagar fatura restante
    await page.getByRole('button', { name: 'Pagar fatura' }).click();
    const pDlg = page.getByRole('dialog', { name: 'Pagar fatura' });
    await pDlg.getByRole('button', { name: 'Confirmar pagamento' }).click();
    await expect(page.locator('#toast')).toHaveText('Fatura paga.');
    await expect(page.getByText('Paga', { exact: true })).toBeVisible();
  });

  test('Configurações: metas exigem soma de 100% e editor de subcategorias mantém um único input vazio ao final', async ({ page }) => {
    await login(page, '/configuracoes');
    await expect(page.locator('#goal-total')).toHaveText('100% de 100%');

    const firstGoal = page.locator('[name="goal0"]');
    await firstGoal.fill('40');
    await expect(page.locator('#goal-total')).toHaveText('95% de 100%');
    await expect(page.getByRole('button', { name: 'Salvar metas' })).toBeDisabled();

    const secondGoal = page.locator('[name="goal1"]');
    await secondGoal.fill('20');
    await expect(page.locator('#goal-total')).toHaveText('100% de 100%');
    await page.getByRole('button', { name: 'Salvar metas' }).click();
    await expect(page.locator('#toast')).toHaveText('Metas atualizadas.');

    // Editor de subcategorias: abrir Moradia (Aluguel, Energia e água)
    await page.getByRole('button', { name: 'Editar Moradia' }).click();
    let dlg = page.getByRole('dialog', { name: 'Editar categoria' });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByLabel('Nome da subcategoria')).toHaveCount(2);
    await expect(dlg.getByLabel('Nova subcategoria')).toHaveCount(1);

    // Preencher o input vazio transforma em linha editável e insere exatamente 1 novo vazio ao final
    await dlg.getByLabel('Nova subcategoria').fill('Condomínio');
    await expect(dlg.getByLabel('Nome da subcategoria')).toHaveCount(3);
    await expect(dlg.getByLabel('Nova subcategoria')).toHaveCount(1);

    // Editar existente e excluir outra mantendo 1 input vazio ao final
    await dlg.getByLabel('Nome da subcategoria').first().fill('Aluguel mensal');
    await dlg.getByRole('button', { name: 'Remover subcategoria Energia e água' }).click();
    await expect(dlg.getByLabel('Nome da subcategoria')).toHaveCount(2);
    await expect(dlg.getByLabel('Nova subcategoria')).toHaveCount(1);

    await dlg.getByRole('button', { name: 'Salvar categoria' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Categoria salva.');
    await expect(page.getByText('Aluguel mensal · Condomínio')).toBeVisible();

    // Cancelar descarta alterações locais em edição
    await page.getByRole('button', { name: 'Editar Moradia' }).click();
    dlg = page.getByRole('dialog', { name: 'Editar categoria' });
    await dlg.getByRole('button', { name: 'Remover subcategoria Condomínio' }).click();
    await dlg.getByLabel('Nova subcategoria').fill('Descartar');
    await dlg.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dlg).toBeHidden();
    await expect(page.getByText('Aluguel mensal · Condomínio')).toBeVisible();
  });

  test('Cadastro, login, edição de perfil pelo menu e Sair funcionam com sessão simulada', async ({ page }) => {
    await page.goto('/cadastro?demo=1');
    await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
    await page.getByLabel('Nome completo').fill('Marina Souza');
    await page.getByLabel('E-mail').fill('marina@orbita.dev');
    await page.getByLabel('Senha', { exact: true }).fill('segredo123');
    await page.getByLabel('Confirmar senha').fill('diferente123');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.getByText('As senhas devem ser iguais.')).toBeVisible();

    await page.getByLabel('Confirmar senha').fill('segredo123');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(/\/visao-geral$/);

    // Abrir edição de perfil pelo item Usuário no menu
    await openSidebarIfMobile(page);
    await expect(page.locator('#sidebar .profile-trigger')).toContainText('Marina Souza');
    await page.getByRole('link', { name: 'Editar perfil' }).click();
    await expect(page.getByRole('heading', { name: 'Meu perfil' })).toBeVisible();

    await page.getByLabel('Nome completo').fill('Marina Rocha');
    await page.getByLabel('E-mail').fill('rocha@orbita.dev');
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.locator('#toast')).toHaveText('Perfil atualizado.');

    await openSidebarIfMobile(page);
    await expect(page.locator('#sidebar .profile-trigger')).toContainText('Marina Rocha');
    await expect(page.locator('#sidebar .profile-trigger .avatar')).toHaveText('MR');

    // Clicar em Sair ao lado do item Usuário limpa a sessão e redireciona ao login
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel('E-mail')).toHaveValue('rocha@orbita.dev');

    // Rota protegida redireciona para /login enquanto desconectado
    await page.goto('/movimentacoes');
    await expect(page).toHaveURL(/\/login$/);
  });
});
