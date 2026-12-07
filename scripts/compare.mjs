// Uso: node scripts/compare.mjs <rotaAngular> <rotuloMenuProtótipo> <LxA> <nome> [acao]
// Gera inspect/cmp-<nome>-proto.png e inspect/cmp-<nome>-ng.png (requer ng serve na porta 4300).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [route, label, size = '1440x900', name = 'tela', action = ''] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const PROTO = 'https://orbita-financas.playfulbard128.chatgpt.site';
const inspectDir = path.resolve(import.meta.dirname, '..', 'inspect');
fs.mkdirSync(inspectDir, { recursive: true });
const browser = await chromium.launch();

async function run(base, isProto) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  await page.goto(isProto ? PROTO : base + '/login', { waitUntil: 'networkidle' });
  await page.getByLabel('E-mail').fill('demo@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha12345');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.waitForTimeout(800);
  if (isProto) {
    if (label) {
      if (w < 820) await page.getByRole('button', { name: 'Abrir menu' }).click();
      await page.locator('#sidebar .nav button', { hasText: label }).click();
    }
  } else {
    await page.goto(base + route);
  }
  await page.waitForTimeout(600);
  if (action) {
    for (const step of action.split(';')) {
      const [kind, ...rest] = step.split('|');
      const arg = rest.join('|');
      if (kind === 'click') {
        const root = (await page.locator('dialog[open]').count()) ? page.locator('dialog[open]').last() : page;
        await root.getByRole('button', { name: arg, exact: true }).first().click();
      }
      if (kind === 'text') await page.getByText(arg).first().click();
      await page.waitForTimeout(400);
    }
  }
  const file = path.join(inspectDir, `cmp-${name}-${isProto ? 'proto' : 'ng'}.png`);
  await page.screenshot({ path: file, fullPage: !action });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(file, 'overflowX=', overflow);
  await page.close();
}
await run('http://localhost:4300', true);
await run('http://localhost:4300', false);
await browser.close();
