import geologica from '@fontsource-variable/geologica/index.css?raw';
import type { Lang } from '#lib/i18n/index.ts';
import admin from './admin.html?raw';

/* Админка для показа по ссылке: /admin в демо без сервера. Разметка и код — копии настоящей
   панели (frontend/admin.html и frontend/assets), отвечает им panel.ts. Отдаёт hooks.server.ts.
   Это не страница SvelteKit намеренно: лишний маршрут дробит общий код витрины, и страница
   товара тяжелеет на 0,6 KiB */

const META: Record<Lang, { title: string; description: string }> = {
	ru: { title: 'Админ-панель ArzonOL', description: 'Демонстрация с тестовыми данными: что люди ищут, какую цену ждут и в какие магазины уходят.' },
	uz: { title: 'ArzonOL boshqaruv paneli', description: 'Sinov ma’lumotlari bilan namoyish: odamlar nimani qidiradi, qanday narxni kutadi va qaysi do‘konlarga o‘tadi.' },
	en: { title: 'ArzonOL admin panel', description: 'A demonstration with test data: what people search for, what price they wait for and which shops they go to.' }
};

// Те же файлы шрифта, что грузит витрина
const files = import.meta.glob<string>('/node_modules/@fontsource-variable/geologica/files/*-wght-normal.woff2', { query: '?url', import: 'default', eager: true });
const fonts = geologica.replace(/url\(\.\/files\/([^)]+)\)/g, (_, name) => `url(${files[`/node_modules/@fontsource-variable/geologica/files/${name}`]})`);

// Как в vite.config.ts: эта страница собирается без SvelteKit, и политику надо поставить самим
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

/* Чем демо отличается от настоящей панели. Строка пропала из admin.html — тест это заметит */
export function panelHtml(lang: Lang, origin: string): string {
	const { title, description } = META[lang];
	const head = `<meta name="description" content="${description}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#121317">
<meta property="og:site_name" content="ArzonOL">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${origin}/og/${lang}.jpg">
<meta name="twitter:card" content="summary_large_image">
<style>${fonts}
html:root { --font-gt-standard: 'Geologica Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; --font-display: var(--font-gt-standard); }</style>
</head>`;
	const changes: [string | RegExp, string][] = [
		['<html lang="uz">', `<html lang="${lang}" data-logos="/logos/">`],
		[/<title>[^<]*<\/title>/, `<title>${title}</title>`],
		[/<link[^>]+fonts\.googleapis\.com[^>]*>\s*<link[^>]+fonts\.gstatic\.com[^>]*>\s*<link[^>]+fonts\.googleapis\.com[^>]*>\s*/, ''],
		['href="/assets/img/logo-turquoise.png"', 'href="/logo-turquoise.png"'],
		['src="/assets/img/logo-turquoise.png"', 'src="/logo-turquoise.png"'],
		['/assets/js/theme-init.js', '/theme-init.js'],
		['</head>', head],
		['class="demo-notice" data-i18n="demo.notice"', 'class="demo-notice demo-notice--view" data-i18n="demo.viewOnly"'],
		// Настоящий ключ магазина сюда вводить нельзя: страница открыта всем
		['id="form-api-key"', 'id="form-api-key" disabled']
	];
	return changes.reduce((html, [from, to]) => {
		const next = html.replace(from, () => to);
		if (next === html) throw new Error(`admin.html: не найдено ${from}`);
		return next;
	}, admin);
}

export const panelPage = (lang: Lang, origin: string) =>
	new Response(panelHtml(lang, origin), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP } });
