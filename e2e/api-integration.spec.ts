import { Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

function todayInSaoPaulo(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')!.value;
  const m = parts.find((p) => p.type === 'month')!.value;
  const d = parts.find((p) => p.type === 'day')!.value;
  return `${y}-${m}-${d}`;
}

async function openSidebarIfMobile(page: Page): Promise<void> {
  const menuBtn = page.getByRole('button', { name: 'Abrir menu' });
  if (await menuBtn.isVisible()) {
    await menuBtn.click();
  }
}

async function registerOnRealApi(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/cadastro');
  await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByLabel('Confirmar senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/visao-geral$/, { timeout: 15_000 });
}

test.describe('Integração Real com Carteira API (Specs 07 e 08)', () => {
  test.describe.configure({ timeout: 90_000 });

  test('fluxo completo: sessão HttpOnly, perfil honesto, metas, categorias, contas, transferências, movimentações e visão geral', async ({
    page,
  }) => {
    const email = `e2e.main.${randomUUID().slice(0, 8)}@orbita.test`;
    const password = 'SenhaForte@2026!Orbita';

    // 1. Cadastro + login real + criação automática da carteira ativa
    await registerOnRealApi(page, email, password);
    await expect(page.getByLabel('Carteira atual')).toContainText('Carteira pessoal');

    // Recarregar a página mantém a sessão real via GET /api/v1/auth/me (cookie HttpOnly)
    await page.reload();
    await expect(page).toHaveURL(/\/visao-geral$/);
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();

    // 2. Meu perfil: modo integrado indica indisponibilidade honesta sem simular sucesso
    await openSidebarIfMobile(page);
    await page.getByRole('link', { name: 'Editar perfil' }).click();
    await expect(page.getByRole('heading', { name: 'Meu perfil' })).toBeVisible();
    await expect(page.getByTestId('profile-api-unavailable')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar perfil' })).toBeDisabled();

    // 3. Configurações: metas de orçamento (100%) e categorias + subcategorias
    await page.goto('/configuracoes');
    await expect(page.getByRole('heading', { name: 'Gestão da carteira' })).toBeVisible();

    const goalPercentages = ['40', '20', '10', '10', '5', '15'];
    for (let i = 0; i < goalPercentages.length; i++) {
      await page.locator(`[name="goal${i}"]`).fill(goalPercentages[i]);
    }
    await expect(page.locator('#goal-total')).toHaveText('100% de 100%');
    await page.getByRole('button', { name: 'Salvar metas' }).click();
    await expect(page.locator('#toast')).toHaveText('Metas atualizadas.');

    // Criar categoria Moradia com subcategorias e Renda com Salário
    await page.getByRole('button', { name: 'Nova categoria' }).click();
    let catDlg = page.getByRole('dialog', { name: 'Nova categoria' });
    await catDlg.getByLabel('Nome da categoria').fill('Moradia');
    await catDlg.getByLabel('Nova subcategoria').fill('Aluguel');
    await catDlg.getByLabel('Nova subcategoria').fill('Condomínio');
    await catDlg.getByRole('button', { name: 'Salvar categoria' }).click();
    await expect(catDlg).toBeHidden();
    await expect(page.getByText('Aluguel · Condomínio')).toBeVisible();

    // Editar subcategoria existente na API (PATCH subcategory com If-Match)
    await page.getByRole('button', { name: 'Editar Moradia' }).click();
    catDlg = page.getByRole('dialog', { name: 'Editar categoria' });
    await catDlg.getByLabel('Nome da subcategoria').nth(1).fill('Condomínio predial');
    await catDlg.getByRole('button', { name: 'Salvar categoria' }).click();
    await expect(catDlg).toBeHidden();
    await expect(page.getByText('Aluguel · Condomínio predial')).toBeVisible();

    await page.getByRole('button', { name: 'Nova categoria' }).click();
    catDlg = page.getByRole('dialog', { name: 'Nova categoria' });
    await catDlg.getByLabel('Nome da categoria').fill('Renda');
    await catDlg.getByLabel('Nova subcategoria').fill('Salário');
    await catDlg.getByRole('button', { name: 'Salvar categoria' }).click();
    await expect(catDlg).toBeHidden();

    // 4. Contas bancárias e Transferências (com regras do diário bancário)
    await page.goto('/contas');
    await expect(page.getByRole('heading', { name: 'Contas bancárias' })).toBeVisible();

    await page.getByRole('button', { name: 'Nova conta' }).click();
    let accDlg = page.getByRole('dialog', { name: 'Nova conta' });
    await accDlg.getByLabel('Nome da conta').fill('Nubank Real');
    await accDlg.getByLabel('Saldo inicial (R$)').fill('2000');
    await accDlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(accDlg).toBeHidden();

    await page.getByRole('button', { name: 'Nova conta' }).click();
    accDlg = page.getByRole('dialog', { name: 'Nova conta' });
    await accDlg.getByLabel('Nome da conta').fill('Itaú Real');
    await accDlg.getByLabel('Saldo inicial (R$)').fill('500');
    await accDlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(accDlg).toBeHidden();
    await expect(page.getByTestId('accounts-total')).toContainText('2.500,00');

    // Na edição integrada, Saldo inicial fica desabilitado (imutável) e apenas o nome é alterado
    await page.getByRole('button', { name: 'Editar conta Nubank Real' }).click();
    accDlg = page.getByRole('dialog', { name: 'Editar conta' });
    await expect(accDlg.getByLabel('Saldo inicial (R$)')).toBeDisabled();
    await accDlg.getByLabel('Nome da conta').fill('Nubank Principal');
    await accDlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(accDlg).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Nubank Principal' })).toBeVisible();

    // Tentar arquivar conta com saldo != 0 retorna erro 409 ACCOUNT_BALANCE_NOT_ZERO
    await page.getByRole('button', { name: 'Excluir conta Itaú Real' }).click();
    const delDlg = page.getByRole('dialog', { name: 'Excluir conta' });
    await delDlg.getByRole('button', { name: 'Confirmar' }).click();
    await expect(delDlg.getByText(/saldo atual igual a R\$ 0,00/)).toBeVisible();
    await delDlg.getByRole('button', { name: 'Cancelar' }).click();

    // Transferir R$ 500,00 de Itaú Real -> Nubank Principal (conserva total R$ 2.500,00 e zera Itaú Real)
    await page.getByRole('button', { name: 'Nova transferência' }).click();
    const trfDlg = page.getByRole('dialog', { name: 'Nova transferência' });
    await trfDlg.getByLabel('Valor (R$)').fill('500');
    await trfDlg.getByLabel('Conta de origem').selectOption({ label: 'Itaú Real' });
    await trfDlg.getByLabel('Conta de destino').selectOption({ label: 'Nubank Principal' });
    await trfDlg.getByRole('button', { name: 'Criar transferência' }).click();
    await expect(trfDlg).toBeHidden();
    await expect(page.getByTestId('accounts-total')).toContainText('2.500,00');

    // Agora Itaú Real tem saldo R$ 0,00 e pode ser arquivada
    await page.getByRole('button', { name: 'Excluir conta Itaú Real' }).click();
    await page.getByRole('dialog', { name: 'Excluir conta' }).getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('#toast')).toHaveText('Conta excluída.');

    // Criar segunda conta ativa Reserva Real (R$ 300,00) e testar transferência + estorno real
    await page.getByRole('button', { name: 'Nova conta' }).click();
    accDlg = page.getByRole('dialog', { name: 'Nova conta' });
    await accDlg.getByLabel('Nome da conta').fill('Reserva Real');
    await accDlg.getByLabel('Saldo inicial (R$)').fill('300');
    await accDlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(accDlg).toBeHidden();
    await expect(page.getByTestId('accounts-total')).toContainText('2.800,00');

    await page.getByRole('button', { name: 'Nova transferência' }).click();
    const trfDlg2 = page.getByRole('dialog', { name: 'Nova transferência' });
    await trfDlg2.getByLabel('Valor (R$)').fill('100');
    await trfDlg2.getByLabel('Conta de origem').selectOption({ label: 'Nubank Principal' });
    await trfDlg2.getByLabel('Conta de destino').selectOption({ label: 'Reserva Real' });
    await trfDlg2.getByRole('button', { name: 'Criar transferência' }).click();
    await expect(trfDlg2).toBeHidden();

    // 5. Movimentações: estornar transferência, Entrada quitada, Saída pendente, Parcelada, Recorrente com reajuste e Baixa em lote
    await page.goto('/movimentacoes');
    await expect(page.getByRole('heading', { name: 'Movimentações' })).toBeVisible();

    // Estorna a transferência entre contas ativas (a outra tem origem arquivada e exige reativação).
    await page
      .locator('.tx', { hasText: 'Nubank Principal → Reserva Real' })
      .getByRole('button', { name: 'Editar Transferência' })
      .click();
    await expect(page).toHaveURL(/\/contas$/);
    const revDlg = page.getByRole('dialog', { name: 'Detalhes da transferência' });
    await expect(revDlg).toBeVisible();
    await revDlg.getByRole('button', { name: 'Estornar transferência' }).click();
    await expect(revDlg).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Transferência estornada.');

    await page.goto('/movimentacoes');
    await expect(page.getByRole('heading', { name: 'Movimentações' })).toBeVisible();

    // Entrada já recebida (initialSettlement atômico -> saldo total sobe de 2.800 para 7.800)
    await page.getByRole('button', { name: 'Nova movimentação' }).click();
    let movDlg = page.getByRole('dialog', { name: 'Nova movimentação' });
    await movDlg.getByRole('button', { name: 'Entrada' }).click();
    await movDlg.getByLabel('Valor (R$)').fill('5000');
    await movDlg.getByLabel('Descrição').fill('Salário mensal');
    await movDlg.getByLabel('Conta bancária').selectOption({ label: 'Nubank Principal' });
    await movDlg.getByLabel(/^Categoria/).selectOption({ label: 'Renda' });
    await movDlg.getByLabel('Subcategoria').selectOption('Salário');
    await movDlg.getByLabel('Já foi pago/recebido?').check();
    await movDlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(movDlg).toBeHidden();
    await expect(page.getByText('Salário mensal')).toBeVisible();

    // Saída pendente (R$ 150,00)
    await page.getByRole('button', { name: 'Nova movimentação' }).click();
    movDlg = page.getByRole('dialog', { name: 'Nova movimentação' });
    await movDlg.getByLabel('Valor (R$)').fill('150');
    await movDlg.getByLabel('Descrição').fill('Internet fibra');
    await movDlg.getByLabel('Conta bancária').selectOption({ label: 'Nubank Principal' });
    await movDlg.getByLabel(/^Categoria/).selectOption({ label: 'Moradia' });
    await movDlg.getByLabel('Meta vinculada').selectOption({ label: 'Custos Fixos' });
    await movDlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(movDlg).toBeHidden();

    // Saída parcelada (2x de R$ 200,00 = R$ 400,00 total)
    await page.getByRole('button', { name: 'Nova movimentação' }).click();
    movDlg = page.getByRole('dialog', { name: 'Nova movimentação' });
    await movDlg.getByLabel('Frequência da movimentação').selectOption('installment');
    await movDlg.getByLabel('Valor total (R$)').fill('400');
    await movDlg.getByLabel('Quantidade de parcelas').fill('2');
    await movDlg.getByLabel('Descrição').fill('Curso Angular');
    await movDlg.getByLabel('Conta bancária').selectOption({ label: 'Nubank Principal' });
    await movDlg.getByLabel(/^Categoria/).selectOption({ label: 'Moradia' });
    await movDlg.getByLabel('Meta vinculada').selectOption({ label: 'Conhecimento' });
    await movDlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(movDlg).toBeHidden();

    // Saída recorrente com alerta de reajuste no próximo mês (R$ 30,00 -> R$ 45,00 após 1 mês)
    await page.getByRole('button', { name: 'Nova movimentação' }).click();
    movDlg = page.getByRole('dialog', { name: 'Nova movimentação' });
    await movDlg.getByLabel('Frequência da movimentação').selectOption('repeat');
    await movDlg.getByLabel('Valor (R$)').fill('30');
    await movDlg.getByLabel('Descrição').fill('Streaming Plus');
    await movDlg.getByLabel('Conta bancária').selectOption({ label: 'Nubank Principal' });
    await movDlg.getByLabel(/^Categoria/).selectOption({ label: 'Moradia' });
    await movDlg.getByLabel('Meta vinculada').selectOption({ label: 'Prazeres' });
    await movDlg.getByLabel('Alerta de reajuste de preço').check();
    await movDlg.getByLabel('Quando reajustar').selectOption('offset');
    await movDlg.getByLabel('Após quantos meses?').fill('1');
    await movDlg.getByLabel('Novo valor (R$)').fill('45');
    await movDlg.getByRole('button', { name: 'Criar movimentação' }).click();
    await expect(movDlg).toBeHidden();

    // Liquidar em lote as movimentações materializadas selecionadas (Internet fibra R$ 150 + 1ª parcela Curso R$ 200 = R$ 350)
    await page.getByLabel('Selecionar Internet fibra').check();
    await page.getByLabel('Selecionar Curso Angular').check();
    await page.getByRole('button', { name: 'Pagar selecionadas (2)' }).click();
    await page.getByRole('dialog', { name: 'Confirmar movimentações' }).getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('#toast')).toContainText('2 movimentações confirmadas.');

    // Verificar persistência real após reload em Contas e Visão geral (2.800 + 5.000 - 350 = R$ 7.450,00)
    await page.goto('/contas');
    await expect(page.getByTestId('accounts-total')).toContainText('7.450,00');

    await page.goto('/visao-geral');
    await page.reload();
    await expect(page.getByText('R$ 7.450,00')).toBeVisible();
    await expect(page.getByText('Reajuste no próximo mês')).toBeVisible();
    await expect(page.getByText(/Streaming Plus passará/)).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test('cartões de crédito/faturas, exportação/importação entre carteiras, membros e logout real', async ({
    page,
    browser,
  }) => {
    const ownerEmail = `e2e.owner.${randomUUID().slice(0, 8)}@orbita.test`;
    const memberEmail = `e2e.member.${randomUUID().slice(0, 8)}@orbita.test`;
    const password = 'SenhaForte@2026!Orbita';

    // Cadastrar usuário membro em contexto isolado
    const memberCtx = await browser.newContext();
    const memberPage = await memberCtx.newPage();
    await registerOnRealApi(memberPage, memberEmail, password);
    await memberCtx.close();

    // Login com usuário dono
    await registerOnRealApi(page, ownerEmail, password);

    // 1. Criar categoria na carteira de origem e gerar link de exportação real (POST /category-exports)
    await page.goto('/configuracoes');
    await page.getByRole('button', { name: 'Nova categoria' }).click();
    const catDlg = page.getByRole('dialog', { name: 'Nova categoria' });
    await catDlg.getByLabel('Nome da categoria').fill('Supermercado');
    await catDlg.getByRole('button', { name: 'Salvar categoria' }).click();
    await expect(catDlg).toBeHidden();

    await page.locator('summary[aria-label="Opções de categorias"]').click();
    await page.getByRole('button', { name: 'Gerar link de exportação' }).click();
    const expDlg = page.getByRole('dialog', { name: 'Exportar categorias via link' });
    await expect(expDlg.locator('#category-link')).not.toHaveValue('');
    const shareLink = await expDlg.locator('#category-link').inputValue();
    expect(shareLink).toContain('#categorias=');
    await expDlg.getByRole('button', { name: 'Fechar janela' }).click();

    // 2. Criar segunda carteira e importar categorias via token (POST /category-imports)
    await page.locator('summary[aria-label="Opções da carteira"]').click();
    await page.getByRole('button', { name: 'Nova carteira' }).click();
    const wDlg = page.getByRole('dialog', { name: 'Nova carteira' });
    await wDlg.getByLabel('Nome da carteira').fill('Casa Real');
    await wDlg.getByRole('button', { name: 'Criar carteira' }).click();
    await expect(wDlg).toBeHidden();
    await expect(page.getByLabel('Carteira atual')).toContainText('Casa Real');

    await page.locator('summary[aria-label="Opções de categorias"]').click();
    await page.getByRole('button', { name: 'Importar via link' }).click();
    const impDlg = page.getByRole('dialog', { name: 'Importar categorias via link' });
    await impDlg.getByLabel('Link de categorias').fill(shareLink);
    await impDlg.getByRole('button', { name: 'Importar categorias' }).click();
    await expect(impDlg).toBeHidden();
    await expect(page.locator('#toast')).toContainText('Estrutura importada · 1 novas categorias.');
    await expect(page.getByText('Supermercado')).toBeVisible();

    // 3. Adicionar e remover membro real por e-mail (POST / DELETE /wallets/{id}/members)
    await page.getByRole('button', { name: 'Adicionar membro' }).click();
    const mDlg = page.getByRole('dialog', { name: 'Adicionar membro' });
    await mDlg.getByLabel('E-mail do membro').fill(memberEmail);
    await mDlg.getByRole('button', { name: 'Salvar membro' }).click();
    await expect(mDlg).toBeHidden();
    await expect(page.getByText(memberEmail)).toBeVisible();

    await page.getByRole('button', { name: 'Gerenciar' }).click();
    const manageDlg = page.getByRole('dialog', { name: 'Gerenciar membro' });
    await manageDlg.getByRole('button', { name: 'Remover membro' }).click();
    await page.getByRole('dialog', { name: 'Remover membro' }).getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('#toast')).toHaveText('Membro removido.');

    // 4. Criar conta bancária e semear cartão/compras pela sessão autenticada para validar /cartoes e /cartoes/:id
    await page.goto('/contas');
    await page.getByRole('button', { name: 'Nova conta' }).click();
    const accDlg = page.getByRole('dialog', { name: 'Nova conta' });
    await accDlg.getByLabel('Nome da conta').fill('Conta Cartão');
    await accDlg.getByLabel('Saldo inicial (R$)').fill('3000');
    await accDlg.getByRole('button', { name: 'Salvar conta' }).click();
    await expect(accDlg).toBeHidden();

    const today = todayInSaoPaulo();
    const currentMonth = today.slice(0, 7);
    const seededCardId = await page.evaluate(
      async ({ todayDate, closingMonth }) => {
        const currentCsrf = async (force = false): Promise<string> => {
          if (force || !document.cookie.includes('XSRF-TOKEN=')) {
            await fetch('/api/v1/auth/csrf', { credentials: 'include' });
          }
          const raw = document.cookie
            .split('; ')
            .filter((c) => c.startsWith('XSRF-TOKEN='))
            .at(-1);
          return decodeURIComponent(raw!.slice(11));
        };

        const postJson = async (url: string, payload: unknown): Promise<Response> => {
          let token = await currentCsrf(false);
          let res = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-XSRF-TOKEN': token,
              'Idempotency-Key': crypto.randomUUID(),
            },
            body: JSON.stringify(payload),
          });
          if (res.status === 403) {
            token = await currentCsrf(true);
            res = await fetch(url, {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                'X-XSRF-TOKEN': token,
                'Idempotency-Key': crypto.randomUUID(),
              },
              body: JSON.stringify(payload),
            });
          }
          return res;
        };

        const walletsRes = await fetch('/api/v1/wallets?page=0&size=20', { credentials: 'include' });
        const wallets = (await walletsRes.json()) as { items: { id: string; name: string }[] };
        const activeWallet = wallets.items.find((w) => w.name === 'Casa Real') ?? wallets.items[0];

        const cardRes = await postJson(`/api/v1/wallets/${activeWallet.id}/cards`, {
          name: 'Visa Infinite Real',
          creditLimit: '5000.00',
          closingDay: 10,
          dueDay: 20,
        });
        if (!cardRes.ok) {
          throw new Error(`createCard failed (${cardRes.status}): ${await cardRes.text()}`);
        }
        const card = (await cardRes.json()) as { id: string };

        for (const [description, amount] of [
          ['Mercado Central', '200.00'],
          ['Farmácia Popular', '80.00'],
        ] as const) {
          const pRes = await postJson(`/api/v1/wallets/${activeWallet.id}/cards/${card.id}/purchases`, {
            description,
            amount,
            purchaseDate: todayDate,
            goalCode: 'FIXED_COSTS',
            targetClosingMonth: closingMonth,
          });
          if (!pRes.ok) {
            throw new Error(`createCardPurchase failed (${pRes.status}): ${await pRes.text()}`);
          }
        }
        return card.id;
      },
      { todayDate: today, closingMonth: currentMonth },
    );

    await page.goto('/cartoes');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Visa Infinite Real' })).toBeVisible();
    await expect(page.getByTestId(`card-open-${seededCardId}`)).toContainText('280,00');

    await page.locator(`[data-card="${seededCardId}"]`).getByRole('link', { name: 'Ver detalhes' }).click();
    await expect(page.getByRole('heading', { name: 'Visa Infinite Real' })).toBeVisible();
    await expect(page.locator('#purchase-rows tr')).toHaveCount(2);

    // Mover Farmácia Popular para próxima fatura (POST /move-invoice)
    await page.locator('summary[aria-label="Ações de Farmácia Popular"]').click();
    await page.getByRole('button', { name: 'Mover para outra fatura' }).click();
    const moveDlg = page.getByRole('dialog', { name: 'Mover para outra fatura' });
    await moveDlg.getByRole('button', { name: 'Mover lançamento' }).click();
    await expect(moveDlg).toBeHidden();
    await expect(page.locator('#purchase-rows tr')).toHaveCount(1);

    // Editar limite do cartão (PATCH /cards/{id} com If-Match)
    await page.getByRole('button', { name: 'Editar cartão' }).click();
    const editCardDlg = page.getByRole('dialog', { name: 'Editar cartão' });
    await editCardDlg.getByLabel('Limite total (R$)').fill('6000');
    await editCardDlg.getByRole('button', { name: 'Salvar cartão' }).click();
    await expect(editCardDlg).toBeHidden();
    await expect(page.locator('#toast')).toContainText('Cartão atualizado');

    // Pagar fatura restante (R$ 200,00) debitando Conta Cartão
    await page.getByRole('button', { name: 'Pagar fatura' }).click();
    const payDlg = page.getByRole('dialog', { name: 'Pagar fatura' });
    await payDlg.getByRole('button', { name: 'Confirmar pagamento' }).click();
    await expect(payDlg).toBeHidden();
    await expect(page.locator('#toast')).toHaveText('Fatura paga.');

    await page.goto('/contas');
    await expect(page.getByTestId('accounts-total')).toContainText('2.800,00');

    // 5. Logout real (POST /api/v1/auth/logout) invalida sessão
    await openSidebarIfMobile(page);
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/movimentacoes');
    await expect(page).toHaveURL(/\/login$/);
  });
});
