/* Сбои скриптов у покупателей уходят в наш API (/api/errors), без стороннего
   сервиса. Адреса отправляются как есть: параметры запроса срезает сервер.
   На одну загрузку страницы — не больше MAX ошибок и каждая только один раз,
   чтобы сломанный цикл не забил канал */
const MAX = 5;
const sent = new Set<string>();

// Шум, который не про наш код: расширения браузера, чужие скрипты без подробностей
const NOISE = /^Script error\.?$|ResizeObserver loop|chrome-extension:|moz-extension:|safari-extension:/i;

export interface ErrorReport {
	message: string;
	source?: string;
	stack?: string;
}

export function shouldReport(report: ErrorReport, origin: string): boolean {
	const message = report.message.trim();
	if (!message || NOISE.test(message) || NOISE.test(report.source ?? '') || NOISE.test(report.stack ?? '')) return false;
	// Ошибка из скрипта с чужого адреса — не наша
	if (report.source && /^https?:\/\//.test(report.source) && !report.source.startsWith(origin)) return false;
	return true;
}

export function reportError(report: ErrorReport, fetchFn: typeof fetch = fetch): void {
	if (typeof window === 'undefined' || !shouldReport(report, location.origin)) return;
	const key = `${report.message}\n${report.source ?? ''}`;
	if (sent.has(key) || sent.size >= MAX) return;
	sent.add(key);
	const body = JSON.stringify({
		message: report.message.slice(0, 2000),
		source: (report.source ?? '').slice(0, 2000),
		stack: (report.stack ?? '').slice(0, 8000),
		page: location.href.slice(0, 2000)
	});
	// keepalive: ошибка при уходе со страницы тоже дойдёт
	fetchFn('/api/errors', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true, credentials: 'omit' })
		.then((r) => r.arrayBuffer())
		.catch(() => {});
}

export function describe(value: unknown): ErrorReport {
	if (value instanceof Error) return { message: `${value.name}: ${value.message}`, stack: value.stack ?? '' };
	return { message: typeof value === 'string' ? value : 'Unhandled rejection: ' + String(value) };
}

/* Для тестов: сбросить счётчик отправленного */
export function resetReported(): void {
	sent.clear();
}
