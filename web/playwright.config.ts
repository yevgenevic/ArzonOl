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
		}
	]
});
