import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-node';
import { defineConfig } from 'vitest/config';

const api = process.env.API_ORIGIN ?? 'http://127.0.0.1:8000';
// Host не подменяем: FastAPI сверяет Origin с адресом, по которому пришёл запрос
const proxy = Object.fromEntries(
	['/api', '/assets', '/admin', '/favicon.ico'].map((path) => [path, { target: api, changeOrigin: false }])
);

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Руны во всём проекте, кроме библиотек. В Svelte 6 можно убрать
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter(),
			// Та же политика, что у FastAPI (backend/main.py). Служебные скрипты SvelteKit
			// получают nonce или хеш; 'unsafe-inline' для скриптов не разрешаем
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'font-src': ['self'],
					'img-src': ['self', 'data:', 'https:'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'frame-ancestors': ['none'],
					'form-action': ['self']
				}
			}
		})
	],
	// Шрифты не встраиваются в CSS как data:-адреса: CSP разрешает шрифты только
	// со своего адреса (font-src 'self'). Остальные мелкие файлы — как обычно
	build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
	server: { proxy },
	preview: { proxy },
	test: { include: ['src/**/*.test.ts'] }
});
