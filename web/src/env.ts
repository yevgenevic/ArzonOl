import { defineEnvVars } from '@sveltejs/kit/env';

/* Настройки сервера SvelteKit. Читаются при запуске, в браузер не попадают */
export const variables = defineEnvVars({
	API_ORIGIN: {
		// На Vercel бэкенда нет: без явного адреса там работает демо из снимка
		schema: (value) => value || (process.env.VERCEL ? 'demo' : 'http://127.0.0.1:8000'),
		description: 'Адрес API каталога (FastAPI); demo — витрина без сервера'
	},
	ALLOW_INDEXING: {
		schema: (value) => value === '1',
		description: 'Открыть витрину поисковикам: только значение 1 и только когда каталог не демонстрационный'
	}
});
