import catalog from './catalog.json';
import products from './products.json';
import details from './details.json';
import showcase from './showcase.json';
import shops from './shops.json';
import { stamp } from './stamp.ts';

/* Страница магазина: гостю без цен, вошедшему с ценами и контактами */
export function demoShop(id: string, who: 'guest' | 'member', now = Date.now()): { status: number; data: unknown } {
	const shop = (shops as Record<string, Record<typeof who, { since: string }>>)[id]?.[who];
	return shop ? { status: 200, data: { ...shop, since: stamp(shop.since, now) } } : { status: 404, data: { detail: 'Магазин не найден' } };
}

/* Демо без бэкенда: снимок гостевых ответов FastAPI (пишет backend/demo_snapshot.py).
   Только для API_ORIGIN=demo. standalone говорит витрине, что сервера нет: вход — одной кнопкой */
export function demoGet(path: string): { status: number; data: unknown } {
	const clean = path.split('?')[0];
	if (clean === '/api/catalog') return { status: 200, data: { ...catalog, standalone: true } };
	if (clean === '/api/products') return { status: 200, data: products };
	if (clean === '/api/showcase') return { status: 200, data: showcase };
	if (clean.startsWith('/api/shops/')) return demoShop(clean.slice('/api/shops/'.length), 'guest');
	const m = clean.match(/^\/api\/products\/([^/]+)\/details$/);
	if (m) {
		const item = (details as Record<string, unknown>)[decodeURIComponent(m[1])];
		return item ? { status: 200, data: item } : { status: 404, data: null };
	}
	return { status: 404, data: null };
}
