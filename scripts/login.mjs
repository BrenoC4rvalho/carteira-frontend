// Abre o Chromium visível para você entrar no protótipo e salva a sessão em inspect/auth.json.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

fs.mkdirSync('inspect', { recursive: true });
const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto('https://orbita-financas.playfulbard128.chatgpt.site');
console.log('Faça login na janela aberta. Aguardando até 5 min a saída da tela de login...');
await page.waitForFunction(() => !document.body.innerText.includes('Log in to access'), null, { timeout: 300000 });
await page.waitForTimeout(2000);
await context.storageState({ path: 'inspect/auth.json' });
console.log('Sessão salva em inspect/auth.json');
await browser.close();
