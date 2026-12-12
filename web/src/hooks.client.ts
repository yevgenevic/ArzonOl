import type { HandleClientError } from '@sveltejs/kit/hooks';
import type { ErrorReport } from '#lib/errors.ts';

/* Сбор ошибок у покупателей: падения скриптов, необработанные обещания и
   ошибки загрузки страниц SvelteKit. Здесь только подписка: сам отправщик
   (#lib/errors.ts) грузится при первой ошибке и не утяжеляет страницу */
function report(value: unknown, source = ''): void {
	void import('#lib/errors.ts')
		.then(({ describe, reportError }) => {
			const base: ErrorReport = typeof value === 'string' && source ? { message: value } : describe(value);
			reportError({ ...base, source: source || base.source });
		})
		.catch(() => {});
}

addEventListener('error', (event) => {
	// Ошибка загрузки картинки или скрипта тоже приходит сюда, но без message
	if (!event.message) return;
	const source = event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : '';
	report(event.error instanceof Error ? event.error : event.message, source);
});

addEventListener('unhandledrejection', (event) => report(event.reason));

export const handleError: HandleClientError = ({ kind, error }) => {
	// Сбой кода — только 'unknown'. 'app' (наши error(404/503)) и 'framework'
	// (неверный адрес) — ожидаемые ответы, а не поломка
	if (kind === 'unknown') report(error);
};
