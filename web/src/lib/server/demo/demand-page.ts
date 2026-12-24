import rubik from '@fontsource-variable/rubik/index.css?raw';
import { LANGS, type Lang } from '#lib/i18n/index.ts';
import { demandReports } from './demand.ts';

/* Страница /{язык}/analytics: отчёт о спросе из админки, только просмотр, цифры тестовые.
   Её отдаёт hooks.server.ts и только в демо без сервера. Это не страница SvelteKit намеренно:
   ещё один маршрут дробит общий код витрины, и страница товара тяжелеет на 0,6 KiB.
   Графики рисует static/demand/ — тот же код, что в админке */

const TEXTS: Record<Lang, Record<'title' | 'notice' | 'langs' | 'period' | 'p30' | 'p90' | 'p364' | 'dark' | 'light' | 'back' | 'noScript', string>> = {
	ru: {
		title: 'Аналитика спроса',
		notice: 'Демонстрация: все цифры на этой странице тестовые. Так команда ArzonOL видит, что люди ищут, какую цену ждут и в какие магазины уходят.',
		langs: 'Язык',
		period: 'Период',
		p30: '30 дней',
		p90: '90 дней',
		p364: 'Год',
		dark: 'Тёмная тема',
		light: 'Светлая тема',
		back: 'На сайт',
		noScript: 'Чтобы увидеть графики, включите JavaScript.'
	},
	uz: {
		title: 'Talab tahlili',
		notice: 'Namoyish: bu sahifadagi barcha raqamlar sinov uchun. ArzonOL jamoasi odamlar nimani qidirishini, qanday narxni kutishini va qaysi do‘konlarga o‘tishini shunday ko‘radi.',
		langs: 'Til',
		period: 'Davr',
		p30: '30 kun',
		p90: '90 kun',
		p364: 'Yil',
		dark: 'Tungi mavzu',
		light: 'Kunduzgi mavzu',
		back: 'Saytga',
		noScript: 'Grafiklarni ko‘rish uchun JavaScriptni yoqing.'
	},
	en: {
		title: 'Demand analytics',
		notice: 'Demonstration: every figure on this page is test data. This is how the ArzonOL team sees what people search for, what price they wait for and which shops they go to.',
		langs: 'Language',
		period: 'Period',
		p30: '30 days',
		p90: '90 days',
		p364: 'Year',
		dark: 'Dark theme',
		light: 'Light theme',
		back: 'To the site',
		noScript: 'Turn on JavaScript to see the charts.'
	}
};

// Те же файлы шрифта, что грузит витрина
const files = import.meta.glob<string>('/node_modules/@fontsource-variable/rubik/files/*-wght-normal.woff2', { query: '?url', import: 'default', eager: true });
const fonts = rubik.replace(/url\(\.\/files\/([^)]+)\)/g, (_, name) => `url(${files[`/node_modules/@fontsource-variable/rubik/files/${name}`]})`);

// Как в vite.config.ts: эта страница собирается без SvelteKit, и политику надо поставить самим
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

export function demandPage(lang: Lang, origin: string): Response {
	const text = TEXTS[lang];
	// Внутри <script> опасен только «<»: он мог бы закрыть тег раньше времени
	const reports = JSON.stringify(demandReports()).replaceAll('<', '\\u003c');
	const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${text.title} | ArzonOL</title>
<meta name="description" content="${text.notice}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#121317">
<meta property="og:site_name" content="ArzonOL">
<meta property="og:title" content="${text.title}">
<meta property="og:description" content="${text.notice}">
<meta property="og:image" content="${origin}/og/${lang}.jpg">
<meta name="twitter:card" content="summary_large_image">
<script src="/theme-init.js"></script>
<link rel="icon" type="image/png" href="/logo-blue.png">
<style>${fonts}</style>
<link rel="stylesheet" href="/assets/css/styles.css">
<link rel="stylesheet" href="/assets/css/theme-tsennik.css">
<link rel="stylesheet" href="/demand/admin.css">
<link rel="stylesheet" href="/demand/demand-page.css">
<script type="module" src="/demand/demand-page.js"></script>
</head>
<body>
<div class="admin-layout">
	<header class="admin-head">
		<div class="admin-title-wrap">
			<img class="admin-logo" src="/logo-blue.png" alt="ArzonOL" width="36" height="36">
			<h1 class="admin-title">${text.title}</h1>
		</div>
		<div class="admin-nav-actions">
			<nav class="admin-lang-switch" aria-label="${text.langs}">
				${LANGS.map((l) => `<a class="admin-lang-btn${l.id === lang ? ' is-active' : ''}" href="/${l.id}/analytics" title="${l.name}"${l.id === lang ? ' aria-current="page"' : ''}>${l.label}</a>`).join('')}
			</nav>
			<button class="admin-btn-back" id="demand-theme" type="button" data-dark="${text.dark}" data-light="${text.light}">${text.dark}</button>
			<a class="admin-btn-back" href="/${lang}">${text.back}</a>
		</div>
	</header>
	<p class="demand-note">${text.notice}</p>
	<main>
		<div class="section-toolbar">
			<div class="periods" role="group" aria-label="${text.period}">
				<button type="button" data-days="30" aria-pressed="true">${text.p30}</button>
				<button type="button" data-days="90" aria-pressed="false">${text.p90}</button>
				<button type="button" data-days="364" aria-pressed="false">${text.p364}</button>
			</div>
		</div>
		<div id="analytics-body"></div>
		<noscript><p>${text.noScript}</p></noscript>
	</main>
</div>
<script type="application/json" id="demand-data">${reports}</script>
</body>
</html>
`;
	return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP } });
}
