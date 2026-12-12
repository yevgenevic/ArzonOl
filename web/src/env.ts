import { defineEnvVars } from '@sveltejs/kit/env';

/* Адрес FastAPI для запросов с сервера SvelteKit. Читается при запуске,
   в браузер не попадает */
export const variables = defineEnvVars({
	API_ORIGIN: {
		schema: (value) => value || 'http://127.0.0.1:8000',
		description: 'Адрес API каталога (FastAPI)'
	}
});
