/* Запросы браузера к API — перенос frontend/assets/js/api.js. Сессия — cookie
   HttpOnly, в JS её нет. Ошибка несёт ключ перевода error.*: сервер отвечает
   по-русски, проверка полей — по-английски, человек должен увидеть свой язык */

export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly key: string,
		readonly detail: string
	) {
		super(key);
	}
}

type Detail = unknown;

export function apiErrorKey(status: number, detail: Detail, path = ''): string {
	const items = Array.isArray(detail) ? (detail as { loc?: unknown[]; msg?: string }[]) : [];
	const fields = items.map((e) => String(e?.loc?.[e.loc.length - 1] ?? ''));
	const text = (items.length ? items.map((e) => e?.msg).join(' ') : String(detail ?? '')).toLowerCase();
	if (!status) return 'error.network';
	if (status === 401) return path.startsWith('/api/auth/login') ? 'error.credentials' : 'error.session';
	if (status === 403) return 'error.forbidden';
	if (status === 404) return 'error.notFound';
	if (status === 409) return text.includes('email') ? 'error.emailTaken' : 'error.conflict';
	if (status === 429) return 'error.rateLimit';
	if (status >= 500) return 'error.server';
	if (status === 400 && path.startsWith('/api/profile/password')) return 'error.currentPassword';
	if (status === 400 || status === 422) {
		if (fields.includes('email')) return 'error.email';
		if (fields.some((f) => f.includes('password'))) return 'error.password';
		return 'error.validation';
	}
	return 'error.generic';
}

function apiError(status: number, detail: Detail, path: string): ApiError {
	const key = apiErrorKey(status, detail, path);
	const raw = Array.isArray(detail)
		? (detail as { msg?: string }[]).map((e) => e?.msg).join('; ')
		: String(detail ?? `HTTP ${status}`);
	if (key === 'error.generic' || key === 'error.server' || key === 'error.network') {
		console.warn(`API ${status || 'offline'} ${path}:`, raw);
	}
	return new ApiError(status, key, raw);
}

export async function api<T = unknown>(
	path: string,
	{ method = 'GET', body, fetchFn = fetch }: { method?: string; body?: unknown; fetchFn?: typeof fetch } = {}
): Promise<T> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), path.startsWith('/api/ai/') ? 55000 : 12000);
	try {
		let res: Response;
		try {
			res = await fetchFn(path, {
				method,
				credentials: 'same-origin',
				signal: controller.signal,
				headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
				...(body !== undefined ? { body: JSON.stringify(body) } : {})
			});
		} catch (cause) {
			// Нет сети или истёк таймаут. Или страницу закрывают: браузер обрывает её запросы,
			// и это не отказ — пауза даёт ей закрыться раньше, чем кто-то начнёт откат
			await new Promise((done) => setTimeout(done));
			throw apiError(0, String((cause as Error)?.message || cause), path);
		}
		if (!res.ok) {
			const payload = (await res.json().catch(() => ({}))) as { detail?: Detail };
			throw apiError(res.status, payload.detail, path);
		}
		return (res.status === 204 ? null : await res.json()) as T;
	} finally {
		clearTimeout(timer);
	}
}

/* Ссылки на магазины: только http(s), иначе — заглушка '#' */
export function safeURL(value: unknown, origin = typeof location === 'undefined' ? 'http://localhost' : location.origin): string {
	try {
		const url = new URL(String(value), origin);
		return ['http:', 'https:'].includes(url.protocol) ? url.href : '#';
	} catch {
		return '#';
	}
}
