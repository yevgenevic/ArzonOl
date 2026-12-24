/* Карточка ссылки (og:image) для Telegram, WhatsApp и соцсетей: static/og/{ru,uz,en}.jpg.
   Цен на ней нет: они меняются, а картинка — нет. Перерисовать: node scripts/og-cards.mjs */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const web = fileURLToPath(new URL('..', import.meta.url));
const url = (path) => pathToFileURL(join(web, path)).href;
const photo = (path) => `<div class="tile"><img src="${url(`static/assets/img/products/${path}.jpg`)}"></div>`;

const TEXT = {
	ru: { title: 'Сравнение цен на мебель, технику и стройматериалы', place: 'Магазины Узбекистана в одном месте' },
	uz: { title: 'Mebel, texnika va qurilish materiallari narxlarini taqqoslash', place: "O'zbekiston do'konlari bir joyda" },
	en: { title: 'Compare prices on furniture, appliances and building materials', place: 'The shops of Uzbekistan in one place' }
};

const html = ({ title, place }) => `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="${url('node_modules/@fontsource-variable/geologica/index.css')}">
<style>
	@font-face { font-family: 'ArzonOL Logo'; src: url('${url('src/lib/fonts/arzonol-logo.woff2')}'); font-weight: 700; }
	* { box-sizing: border-box; margin: 0; }
	body { display: grid; grid-template-columns: 620px 1fr; width: 1200px; height: 630px; background: #fff; color: #0b2a2e; font-family: 'Geologica Variable'; }
	.text { display: flex; flex-direction: column; justify-content: center; padding: 0 40px 0 64px; }
	.mark { display: flex; align-items: center; font-family: 'ArzonOL Logo'; font-size: 92px; font-weight: 700; letter-spacing: -0.035em; line-height: 1; }
	.mark img { width: 76px; height: 76px; margin: 0 2px; }
	.mark b { color: #00838c; }
	h1 { margin-top: 36px; font-size: 40px; font-weight: 700; line-height: 1.12; letter-spacing: -0.03em; }
	p { margin-top: 20px; color: #4d6569; font-size: 26px; line-height: 1.3; }
	.tiles { display: grid; grid-template: 1fr 1fr / 1fr 1fr; gap: 20px; padding: 40px; background: #27c3c4; }
	.tile { display: grid; place-items: center; overflow: hidden; border-radius: 28px; background: #fff; }
	.tile img { width: 100%; height: 100%; padding: 14px; object-fit: contain; filter: brightness(1.08); mix-blend-mode: multiply; }
</style>
<div class="text">
	<div class="mark">Arzon<img src="${url('static/logo-turquoise.png')}"><b>L</b></div>
	<h1>${title}</h1>
	<p>${place}</p>
</div>
<div class="tiles">${['furniture/f01', 'electronics/t01', 'construction/q01', 'furniture/f05'].map(photo).join('')}</div>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
const browser = await chromium.launch();
try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
	for (const [lang, text] of Object.entries(TEXT)) {
		const file = join(dir, `${lang}.html`);
		writeFileSync(file, html(text));
		await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' });
		await page.evaluate(() => document.fonts.ready);
		await page.screenshot({ path: join(web, `static/og/${lang}.jpg`), type: 'jpeg', quality: 88 });
	}
} finally {
	await browser.close();
	rmSync(dir, { recursive: true });
}
