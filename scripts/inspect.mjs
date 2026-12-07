import { chromium } from '@playwright/test';
import fs from 'node:fs';

const URL = 'https://orbita-financas.playfulbard128.chatgpt.site';
const out = process.argv[2] ?? 'inspect/home';
fs.mkdirSync('inspect', { recursive: true });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(URL, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${out}.png`, fullPage: true });
fs.writeFileSync(`${out}.txt`, await page.locator('body').innerText());
fs.writeFileSync(`${out}.html`, await page.content());
console.log(page.url());
console.log((await page.locator('body').innerText()).slice(0, 2000));
await browser.close();
