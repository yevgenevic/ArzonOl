import catalog from './catalog.json';
import products from './products.json';
import details from './details.json';
import showcase from './showcase.json';

/* Демо без бэкенда: снимок гостевых ответов FastAPI (пишет backend/demo_snapshot.py).
   Только для API_ORIGIN=demo. standalone говорит витрине, что сервера нет: вход — одной кнопкой */
export function demoGet(path: string): { status: number; data: unknown } {
	const clean = path.split('?')[0];
	if (clean === '/api/catalog') return { status: 200, data: { ...catalog, standalone: true } };
	if (clean === '/api/products') return { status: 200, data: products };
	if (clean === '/api/showcase') return { status: 200, data: showcase };
	const m = clean.match(/^\/api\/products\/([^/]+)\/details$/);
	if (m) {
		const item = (details as Record<string, unknown>)[decodeURIComponent(m[1])];
		return item ? { status: 200, data: item } : { status: 404, data: null };
	}
	return { status: 404, data: null };
}
