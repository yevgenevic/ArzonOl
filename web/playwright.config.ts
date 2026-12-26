import { defineConfig } from '@playwright/test';

// Тесты идут по собранной витрине (vite preview), а не по dev-серверу:
// так проверяется то же, что уйдёт на сервер, включая политику CSP
export default defineConfig({
	testDir: 'tests',
	use: { baseURL: 'http://localhost:4173' },
	webServer: [
		{ command: 'node tests/start-api.mjs', url: 'http://127.0.0.1:8100/api/health', reuseExistingServer: false },
		{
			command: 'npm run build && npm run preview',
			env: { API_ORIGIN: 'http://127.0.0.1:8100' },
			url: 'http://localhost:4173',
			reuseExistingServer: false
		},
		// Та же сборка, но API «лежит»: для tests/api-down.spec.ts. Запускается так же,
		// как на сервере (node build), и стартует после предыдущего — сборка уже готова
		{
			command: 'node build',
			env: { PORT: '4174', HOST: '127.0.0.1', API_ORIGIN: 'http://127.0.0.1:9' },
			url: 'http://127.0.0.1:4174/robots.txt',
			reuseExistingServer: false
		},
		// Демо без сервера, как на Vercel: для tests/demo.spec.ts
		{
			command: 'node build',
			env: { PORT: '4175', HOST: '127.0.0.1', ORIGIN: 'http://localhost:4175', API_ORIGIN: 'demo' },
			url: 'http://127.0.0.1:4175/robots.txt',
			reuseExistingServer: false
		},
		// Та же сборка, а в каталоге ещё и пробные товары: для tests/constructor-choice.spec.ts
		{ command: 'node tests/start-more.mjs', url: 'http://127.0.0.1:4176/robots.txt', reuseExistingServer: false }
	]
});
