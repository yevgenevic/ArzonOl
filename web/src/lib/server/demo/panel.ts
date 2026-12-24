import { demandReports } from './demand.ts';
import panel from './panel.json';

/* Ответы админки в демо: только просмотр, данные тестовые (снимок пишет backend/demo_snapshot.py).
   Поэтому и открыта всем: секретов в ней нет */

// Время в снимке постоянное. Сдвигаем так, чтобы «2 часа назад» оставалось двумя часами
const stamp = (value: string, now: number) =>
	new Date(now - (Date.parse(`${panel.now.replace(' ', 'T')}Z`) - Date.parse(`${value.replace(' ', 'T')}Z`))).toISOString().slice(0, 19).replace('T', ' ');

export function panelAnswer(method: string, path: string, query: URLSearchParams, now = Date.now()): { status: number; data: unknown } | null {
	if (method === 'GET' && path === '/api/stats/full') {
		const report = demandReports(now)[query.get('days') ?? '30'];
		return report ? { status: 200, data: report } : { status: 422, data: { detail: 'Период: 30, 90 или 364 дня' } };
	}
	if (!path.startsWith('/api/admin/')) return null;
	if (method === 'GET' && path === '/api/admin/integrations') {
		const { integrations } = panel;
		return { status: 200, data: { ...integrations, logs: integrations.logs.map((l) => ({ ...l, created_at: stamp(l.created_at, now) })) } };
	}
	if (method === 'GET' && path === '/api/admin/errors')
		return { status: 200, data: { errors: panel.errors.map((e) => ({ ...e, first_seen: stamp(e.first_seen, now), last_seen: stamp(e.last_seen, now) })) } };
	// Как на сервере: пробный запуск и проверка ничего не меняют
	if (method === 'POST' && /^\/api\/admin\/integrations\/(sync\/[\w-]+|sync-all|test)$/.test(path)) return { status: 200, data: { ok: true, success: true, demo: true } };
	if (method === 'GET') return null;
	return { status: 403, data: { detail: 'view-only' } };
}
