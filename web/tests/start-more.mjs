// Каталог демо и ещё несколько пробных товаров: в настоящем на каждое место в комнате пока
// один товар, а выбор другого надо проверять. Запускается из playwright.config.ts после сборки, порт 4176
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const read = (name) => JSON.parse(readFileSync(new URL(`../src/lib/server/demo/${name}.json`, import.meta.url), 'utf8'));
const [catalog, { products }, showcase] = ['catalog', 'products', 'showcase'].map(read);

/* Номер, название, цена и товар, у которого берём фото и всё остальное */
const MORE = [
	['p1', 'Стул белый (проба)', 450_000, 'f11'],
	['p2', 'Стул красный (проба)', 520_000, 'f11'],
	['p3', 'Стулья барные (проба)', 700_000, 'f11'],
	['p4', 'Обеденный стол 180×90 (проба)', 3_900_000, 'f04'],
	['p5', 'Холодильник двухкамерный белый (проба)', 6_100_000, 't01'],
	['p6', 'Ламинат 32 класс Орех 2 м² (проба), м²', 99_000, 'q04'],
	['p7', 'Диван серый 200×90 (проба)', 4_300_000, 'f01']
];
const all = [...products, ...MORE.map(([id, title, minPrice, like]) => ({ ...products.find((p) => p.id === like), id, title: { ru: title, uz: title, en: title }, minPrice }))];

const ANSWERS = { '/api/catalog': catalog, '/api/products': { unlocked: false, products: all }, '/api/showcase': showcase, '/api/health': { ok: true } };

/* Собранный сайт и его API на одном адресе: сайт сам ходит сюда же за каталогом */
const PORT = 4176;
process.env.API_ORIGIN = `http://127.0.0.1:${PORT}`;
process.env.ORIGIN = `http://localhost:${PORT}`;
const { handler } = await import('../build/handler.js');
createServer((req, res) => {
	const path = req.url.split('?')[0];
	if (!path.startsWith('/api/')) return handler(req, res);
	res.writeHead(ANSWERS[path] ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(ANSWERS[path] ?? { detail: 'нет' }));
}).listen(PORT, '127.0.0.1');
