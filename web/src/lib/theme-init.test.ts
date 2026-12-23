import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Цвет строки браузера у витрин разный (theme-blue.css), остальное в файле одно и то же
const colors = (js: string) => js.match(/#[0-9a-f]{6}/g);
const logic = (js: string) => js.replace(/#[0-9a-f]{6}/g, '#');

test('theme-init.js works the same as in the old storefront', () => {
	const fresh = readFileSync('static/theme-init.js', 'utf8');
	expect(logic(fresh)).toBe(logic(readFileSync('../frontend/assets/js/theme-init.js', 'utf8')));
});

test('browser bar colours are the same in every place that sets them', () => {
	const [dark, light] = colors(readFileSync('static/theme-init.js', 'utf8'))!;
	const html = readFileSync('src/app.html', 'utf8');
	expect(html).toContain(`(prefers-color-scheme: light)" content="${light}"`);
	expect(html).toContain(`(prefers-color-scheme: dark)" content="${dark}"`);
	expect(readFileSync('src/lib/state/theme.svelte.ts', 'utf8')).toContain(`{ light: '${light}', dark: '${dark}' }`);
	expect(readFileSync('src/lib/styles/theme-blue.css', 'utf8')).toContain(`--blue-page: ${dark};`);
});
