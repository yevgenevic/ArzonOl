import { defineEnvVars } from '@sveltejs/kit/env';

/* Настройки сервера SvelteKit. Читаются при запуске, в браузер не попадают */
export const variables = defineEnvVars({
	API_ORIGIN: {
		schema: (value) => value || 'http://127.0.0.1:8000',
		description: 'Адрес API каталога (FastAPI)'
	},
	ALLOW_INDEXING: {
		schema: (value) => value === '1',
		description: 'Открыть витрину поисковикам: только значение 1 и только когда каталог не демонстрационный'
	}
});
