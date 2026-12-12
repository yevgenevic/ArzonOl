# Переезд на SvelteKit, этап 1 «Каталог» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Главная, страницы категорий и поиск новой витрины приходят с сервера уже с товарами и ценой «от» для гостя и ведут себя как в старой витрине: ленты, сортировка, фильтры, подсказки поиска, окно «Каталог», заголовки страниц и выключатель индексации.

**Architecture:** Сервер SvelteKit берёт у FastAPI гостевой каталог (с кешем до 30 секунд) и отдаёт его макету; страницы строят списки чистыми функциями, которые одинаково работают на сервере и в браузере. Сортировка и фильтры — состояние в браузере, в адрес попадают только категория и запрос. Компоненты повторяют разметку и классы старой витрины, общие стили не меняются.

**Tech Stack:** SvelteKit 3, Svelte 5 (руны), TypeScript 6, Vitest, Playwright; FastAPI не меняется.

**Spec:** `docs/superpowers/specs/2026-12-12-sveltekit-migration-design.md` — строка «1. Каталог» раздела 7; разделы 6.2, 6.3, 6.4, 6.7, 6.8, 6.9; приложение А.

## Global Constraints

- Ветка `sveltekit-stage-1`, созданная от `sveltekit-stage-0` (этап 0 в `main` не слит). В `main` не пушить.
- Всё из Global Constraints плана этапа 0 остаётся в силе: SvelteKit 3 (не 2), `frontend/` и `backend/` не изменяются, общие стили не копируются и не правятся, новые правила — только в `web/src/app.css`, без `{@html}` с данными, сервер SvelteKit → FastAPI только GET без cookie, ключи `localStorage` и формат значений прежние.
- Импорты `#lib/...` пишутся с расширением файла (`#lib/catalog/view.ts`, `#lib/components/Card.svelte`).
- Модули состояния (`*.svelte.ts`) ничего не читают из `window`/`localStorage` при импорте и не меняют состояние на сервере: сохранённое читается в `init()`, которую вызывает макет после монтирования.
- Сгенерированные словари `web/src/lib/i18n/{ru,uz,en}.ts` не правятся. Новые тексты — в `web/src/lib/i18n/extra/{ru,uz,en}.ts`.
- Страница с сервера всегда гостевая. Вход, избранное, сравнение, окно товара и AI — этапы 2–4; в этом этапе их кнопки есть в разметке, но не работают.
- Гостю из цен показывается только `minPrice`. Ни разметка, ни вложенные данные страницы не содержат других цен.
- Кеш гостевого каталога на сервере SvelteKit — не дольше 60 секунд (в плане — 30).
- После каждой задачи проходят `npm test`, `npm --prefix web run check`, `npm run test:e2e`.

## Решения, принятые в плане

Проект оставил их исполнителю или не описал. Владелец видит их в отчёте по этапу.

1. **Карточка гостя.** На месте «Цены после входа» — строка цены той же разметки, что у вошедшего в старой витрине («от 8 900 000 сум»), ниже — значки магазинов по названию и «В наличии: n из m». Нет в наличии — «Нет в наличии», как у вошедшего.
2. **Фильтр по площадке у гостя** цену не меняет: «от» остаётся самой низкой ценой товара.
3. **Сортировка у гостя.** «Сначала выгодные» работает по `minPrice` и стоит по умолчанию. «Макс. скидка» гостю недоступна, как сейчас; если она сохранена — показывается «Сначала выгодные», сохранённое значение не затирается.
4. **Поиск — по всему каталогу.** Сочетание «категория + запрос» (заголовок «Мебель · «диван»») не переносится: в адресе либо категория, либо запрос.
5. **Прокрутка.** Переход внутри сайта к категории или результатам прокручивает к списку по правилу старой витрины (`revealResults`). Прямой заход по адресу начинается с верха страницы.
6. **Клик по карточке, сердечко, сравнение, вход** ничего не делают до этапов 2–3. **Выбор подсказки поиска** до этапа 2 ищет название товара; на этапе 2 начнёт открывать товар.
7. **Карта сайта** до этапа 2 перечисляет только главную и категории.
8. **Новые тексты** (заголовки страниц, страница 404) написаны в задаче 4 на трёх языках и показываются владельцу в отчёте.

## Review Focus

1. **Странный запрос в `/search`:** пустой, из пробелов, эмодзи, 2000 знаков, HTML, повторённый параметр `?q=a&q=b` — не 500, не растянутая страница, не исполненный HTML. → Задача 7.
2. **Мусор в `localStorage`:** `arzonol:sort` = `"hack"`, число, `{bad`; `arzonol:recent-searches` — не массив, массив с числами и HTML — значения по умолчанию, текст вместо разметки. → Задачи 6 и 8.
3. **Неровные данные каталога:** товар без миниатюр, без цены, с неизвестной площадкой; категория без товаров; id из «созвездия», которого нет в каталоге — страница рисуется. → Задача 5.
4. **API аналитики не отвечает:** поиск всё равно переходит к результатам. → Задача 8.
5. **Клавиатура в подсказках:** Enter при наборе через IME не выбирает вариант; Tab закрывает подсказки; первый Esc закрывает подсказки и не стирает текст. → Задача 8.

---

## Перед началом

- [ ] `git checkout sveltekit-stage-0 && git checkout -b sveltekit-stage-1`, затем `git add docs/superpowers/plans/2026-12-12-sveltekit-stage-1-catalogue.md && git commit -m "Add stage 1 plan"`.
- [ ] Исходное состояние зелёное: `npm test && npm --prefix web run check && npm run test:e2e` → 21 тест Python, 9 Node, 19 Vitest, 32 сквозных.

## Файлы этапа

| Файл | Ответственность |
|---|---|
| `web/src/lib/types.ts` | типы товара |
| `web/src/lib/server/cache.ts`, `server/api.ts` | кеш и чтение каталога |
| `web/src/lib/catalog/context.svelte.ts` | каталог для компонентов |
| `web/src/lib/catalog/prices.ts`, `view.ts`, `search.ts`, `card.ts`, `home.ts` | чистая логика: цены, сортировка и фильтры, поиск, данные карточки и главной |
| `web/src/lib/i18n/extra/*.ts` | новые тексты |
| `web/src/lib/state/filters.svelte.ts`, `search.svelte.ts` | сортировка и фильтры; текст запроса и недавние запросы |
| `web/src/lib/overlay.svelte.ts` | появление, уход и фокус окон |
| `web/src/lib/seo.ts`, `components/Seo.svelte` | заголовки, канонический адрес, индексация |
| `web/src/lib/components/` | `Card`, `Stars`, `Scroller`, `Hero`, `CategoryPills`, `CatsGrid`, `HomeSections`, `Partners`, `ControlsBar`, `Results`, `SearchBox`, `CatalogModal` |
| `web/src/routes/[lang=lang]/+page.svelte`, `category/[id]/`, `search/` | страницы |
| `web/src/routes/robots.txt/+server.ts`, `sitemap.xml/+server.ts` | правила и карта сайта |
| `web/tests/*.spec.ts` | сквозные тесты |

---

### Task 1: Каталог на сервере и в компонентах

**Files:**
- Create: `web/src/lib/server/cache.ts`, `web/src/lib/server/cache.test.ts`, `web/src/lib/catalog/context.svelte.ts`
- Modify: `web/src/lib/types.ts`, `web/src/lib/server/api.ts`, `web/src/lib/server/api.test.ts`, `web/src/routes/[lang=lang]/+layout.server.ts`, `web/src/routes/[lang=lang]/+layout.svelte`, `web/package.json` (удалить строку `"#lib": "./src/lib/index.js"` — файла нет)

**Interfaces:**
- Produces:

```ts
// #lib/types.ts
export interface Availability { platform: string; inStock: boolean }
export interface Offer { platform: string; price: number; inStock: boolean; delivery: number; url: string }
export interface PricePoint { date: string; price: number }
export interface Product {
	id: string; cat: string; brand: string; title: Localized;
	rating: number; reviews: number; sold: number;
	image: string; thumbs: string[];
	minPrice: number | null; offersCount: number;
	availability: Availability[]; offers: Offer[]; history: PricePoint[];
}
// #lib/server/cache.ts
export function cached<T>(key: string, ttlMs: number, load: () => Promise<T>, now?: () => number): Promise<T>;
export function clearCache(): void;
// #lib/server/api.ts
export const CATALOG_TTL_MS: 30000;
export function getProducts(fetchFn?: typeof fetch): Promise<Product[]>; // GET /api/products → поле products; не массив → 503
// getCatalogRefs и getProducts идут через cached(...)
// #lib/catalog/context.svelte.ts
export interface Catalog { refs: CatalogRefs; products: Product[]; unlocked: boolean }
export function provideCatalog(get: () => Catalog): void;
export function useCatalog(): Catalog; // свойства читают текущее значение, как useI18n
```

- Данные `[lang=lang]/+layout.server.ts`: `{ refs: CatalogRefs; products: Product[] }` (оба запроса параллельно). Макет вызывает `provideCatalog(() => ({ refs: data.refs, products: data.products, unlocked: false }))`.
- `cached`: одновременные вызовы с одним ключом делят один запрос; отклонённый результат не кешируется.

- [ ] **Step 1: Падающие тесты** `web/src/lib/server/cache.test.ts`:

```ts
import { beforeEach, expect, test, vi } from 'vitest';
import { cached, clearCache } from './cache.ts';

beforeEach(clearCache);

test('loads once within the ttl and again after it', async () => {
	let time = 1000;
	const load = vi.fn(async () => 'v' + load.mock.calls.length);
	expect(await cached('k', 30000, load, () => time)).toBe('v1');
	time += 29999;
	expect(await cached('k', 30000, load, () => time)).toBe('v1');
	time += 2;
	expect(await cached('k', 30000, load, () => time)).toBe('v2');
	expect(load).toHaveBeenCalledTimes(2);
});

test('concurrent callers share one request; keys are independent', async () => {
	const load = vi.fn(async () => 'x');
	await Promise.all([cached('a', 1000, load), cached('a', 1000, load), cached('b', 1000, load)]);
	expect(load).toHaveBeenCalledTimes(2);
});

test('a failure is not cached', async () => {
	const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('ok');
	await expect(cached('k', 1000, load)).rejects.toThrow('down');
	expect(await cached('k', 1000, load)).toBe('ok');
});
```

В `api.test.ts` добавить (и вызвать `clearCache()` в `afterEach`):

```ts
test('products come from the products field and must be an array', async () => {
	expect(await getProducts(json({ unlocked: false, products: [{ id: 'f01' }] }) as typeof fetch)).toEqual([{ id: 'f01' }]);
	clearCache();
	await expect(getProducts(json({ products: null }) as typeof fetch)).rejects.toMatchObject({ status: 503 });
});
```

- [ ] **Step 2:** `npm --prefix web run test:unit` → FAIL: нет `./cache.ts`, нет `getProducts`.
- [ ] **Step 3: Реализовать** по блоку Interfaces.
- [ ] **Step 4:** `npm --prefix web run test:unit && npm --prefix web run check && npm run test:e2e` → 23 теста Vitest, 0 ошибок, 32 сквозных.
- [ ] **Step 5: Commit** — `git commit -m "Load the guest catalogue on the server with a short cache"`.

---

### Task 2: Цены, сортировка и фильтры

**Files:**
- Create: `web/src/lib/catalog/prices.ts`, `web/src/lib/catalog/view.ts`, `web/src/lib/catalog/prices.test.ts`, `web/src/lib/catalog/view.test.ts`

**Interfaces:**
- Consumes: `Product`, `Offer` из задачи 1.
- Produces:

```ts
// #lib/catalog/prices.ts — перенос из frontend/assets/js/data.js, строки 29–75
type Priced = Pick<Product, 'offers'> & Partial<Pick<Product, 'minPrice' | 'availability' | 'offersCount'>>;
export function bestOffer(p: Priced | null | undefined): Offer | null;
export function priceRange(p: Priced): { min: number | null; max: number | null };
export function savings(p: Priced): { amount: number; percent: number };
export function lowestPrice(p: Priced): number | null; // bestOffer(p)?.price ?? p.minPrice ?? null
export function inStockCount(p: Priced): number;       // по availability, иначе по offers
export function offersCount(p: Priced): number;
// #lib/catalog/view.ts — перенос sortAndFilterItems (search.js, строки 2–36) и truncateMiddle (app.js, строка 713)
export type SortKey = 'priceAsc' | 'savingsDesc' | 'ratingDesc' | 'popularDesc';
export const SORT_KEYS: readonly SortKey[];
export interface ViewFilters { sort: SortKey; inStockOnly: boolean; platform: string | null }
export const DEFAULT_FILTERS: ViewFilters; // priceAsc, false, null
export function effectiveSort(saved: unknown, unlocked: boolean): SortKey;
export function sortAndFilter<T extends Product>(items: T[], filters: ViewFilters): T[]; // исходный массив не меняет
export function truncateMiddle(text: string, max: number): string;
```

- `effectiveSort`: не один из `SORT_KEYS` → `priceAsc`; гость и `savingsDesc` → `priceAsc`.
- `priceAsc` сортирует по `lowestPrice`; товар без цены — в конец.

- [ ] **Step 1: Падающие тесты.** Первые три переносят тесты 2–4 из `tests/frontend.test.js`.

`prices.test.ts`:

```ts
import { expect, test } from 'vitest';
import { bestOffer, inStockCount, lowestPrice, offersCount, priceRange, savings } from './prices.ts';

const offer = (price: number, inStock = true) => ({ platform: 'x', price, inStock, delivery: 1, url: '#' });

test('no stock means no price and no deal', () => {
	const p = { offers: [offer(100, false)] };
	expect(bestOffer(p)).toBeNull();
	expect(priceRange(p)).toEqual({ min: null, max: null });
	expect(savings(p)).toEqual({ amount: 0, percent: 0 });
	expect(bestOffer(null)).toBeNull();
});

test('range and savings use in-stock offers only', () => {
	const p = { offers: [offer(800), offer(1000), offer(100, false)] };
	expect(bestOffer(p)?.price).toBe(800);
	expect(priceRange(p)).toEqual({ min: 800, max: 1000 });
	expect(savings(p)).toEqual({ amount: 200, percent: 20 });
});

test('guest price comes from minPrice, member price from offers', () => {
	expect(lowestPrice({ offers: [], minPrice: 500 })).toBe(500);
	expect(lowestPrice({ offers: [], minPrice: null })).toBeNull();
	expect(lowestPrice({ offers: [offer(700)], minPrice: 500 })).toBe(700);
});

test('counts work without offers', () => {
	const guest = { offers: [], offersCount: 3, availability: [{ platform: 'a', inStock: true }, { platform: 'b', inStock: false }] };
	expect(inStockCount(guest)).toBe(1);
	expect(offersCount(guest)).toBe(3);
	expect(offersCount({ offers: [offer(1), offer(2)] })).toBe(2);
});
```

`view.test.ts`:

```ts
import { expect, test } from 'vitest';
import type { Product } from '../types.ts';
import { DEFAULT_FILTERS, effectiveSort, sortAndFilter, truncateMiddle } from './view.ts';

const product = (id: string, extra: Partial<Product> = {}): Product => ({
	id, cat: 'x', brand: 'B', title: { ru: id, uz: id, en: id }, rating: 0, reviews: 0, sold: 0,
	image: '', thumbs: [], minPrice: null, offersCount: 0, availability: [], offers: [], history: [], ...extra
});
const ids = (list: Product[]) => list.map((p) => p.id).join();

test('guest filters use availability, not hidden prices', () => {
	const list = [
		product('a', { availability: [{ platform: 'uzum', inStock: true }] }),
		product('b', { availability: [{ platform: 'olcha', inStock: false }] })
	];
	expect(ids(sortAndFilter(list, { sort: 'priceAsc', inStockOnly: true, platform: 'uzum' }))).toBe('a');
	expect(ids(sortAndFilter(list, { ...DEFAULT_FILTERS, platform: 'olcha' }))).toBe('');
});

test('price sort uses the lowest price and puts products without one last', () => {
	const list = [product('none'), product('a', { minPrice: 500 }), product('b', { minPrice: 300 })];
	expect(ids(sortAndFilter(list, DEFAULT_FILTERS))).toBe('b,a,none');
	expect(ids(list)).toBe('none,a,b'); // исходный массив не тронут
});

test('other sorts', () => {
	const list = [product('a', { rating: 4, sold: 9 }), product('b', { rating: 5, sold: 1 })];
	expect(ids(sortAndFilter(list, { ...DEFAULT_FILTERS, sort: 'ratingDesc' }))).toBe('b,a');
	expect(ids(sortAndFilter(list, { ...DEFAULT_FILTERS, sort: 'popularDesc' }))).toBe('a,b');
});

test('effectiveSort survives junk and keeps savings for members only', () => {
	for (const junk of [undefined, null, 42, 'hack', {}, []]) expect(effectiveSort(junk, false)).toBe('priceAsc');
	expect(effectiveSort('ratingDesc', false)).toBe('ratingDesc');
	expect(effectiveSort('savingsDesc', false)).toBe('priceAsc');
	expect(effectiveSort('savingsDesc', true)).toBe('savingsDesc');
});

test('truncateMiddle keeps both ends and counts characters, not code units', () => {
	expect(truncateMiddle('короткий', 40)).toBe('короткий');
	const cut = truncateMiddle('a'.repeat(30) + 'b'.repeat(30), 40);
	expect([...cut]).toHaveLength(40);
	expect(cut).toMatch(/^a+…b+$/);
	expect([...truncateMiddle('🔥'.repeat(50), 10)]).toHaveLength(10);
});
```

- [ ] **Step 2:** `npm --prefix web run test:unit` → FAIL: модулей нет.
- [ ] **Step 3: Реализовать.** Общих переменных страницы (`state`, `PRODUCTS`) в перенесённых функциях быть не должно — всё приходит параметрами.
- [ ] **Step 4:** `npm --prefix web run test:unit && npm --prefix web run check` → 32 теста Vitest, 0 ошибок.
- [ ] **Step 5: Commit** — `git commit -m "Port price maths, sorting and filters as pure functions"`.

---

### Task 3: Поиск

**Files:**
- Create: `web/src/lib/catalog/search.ts`, `web/src/lib/catalog/search.test.ts`

**Interfaces:**
- Consumes: `Product`, `Category`, `Lang`.
- Produces:

```ts
// перенос из frontend/assets/js/search.js, строки 38–171: синонимы, таблицы транслитерации, нормализация, корпус, оценка
export function normalizeSearchText(text: unknown): string;
export interface CatalogSearch {
	match(product: Product, query: string): boolean; // пустой запрос — true; запрос, пустой после нормализации, — false
	search(query: string, lang: Lang): Product[];    // пустой запрос — []; порядок по оценке, название берётся на языке lang
}
export function createSearch(products: Product[], categories: Category[]): CatalogSearch;
```

- Корпус слов товара кешируется внутри созданного объекта (`Map` по `id`), а не в свойстве товара: сервер обслуживает три языка сразу, и объекты товаров общие для всех запросов.

- [ ] **Step 1: Падающие тесты** `search.test.ts` (первый переносит тест 5 из `tests/frontend.test.js`):

```ts
import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { createSearch, normalizeSearchText } from './search.ts';

const product = (id: string, brand: string, cat: string, ru: string, uz: string, en: string): Product => ({
	id, cat, brand, title: { ru, uz, en }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [],
	minPrice: null, offersCount: 0, availability: [], offers: [], history: []
});
const cats: Category[] = [{ id: 'mebel', icon: '', glyph: '', label: { ru: 'Мебель', uz: 'Mebel', en: 'Furniture' }, hint: { ru: '', uz: '', en: '' } }];
const list = [
	product('a', 'Samsung', 'x', 'Телефон', 'Telefon', 'Phone'),
	product('b', 'Artel', 'y', 'Холодильник', 'Muzlatkich', 'Fridge'),
	product('c', 'Milan', 'mebel', 'Угловой диван «Милан»', 'Burchak divan «Milan»', 'Corner sofa Milan')
];
const ids = (found: Product[]) => found.map((p) => p.id).join();

test('emoji or punctuation-only query finds nothing', () => {
	const s = createSearch(list, cats);
	for (const q of ['🔥🔥🔥', '!!!', '手机', '  ?? ']) expect(s.search(q, 'ru'), q).toHaveLength(0);
	expect(list.filter((p) => s.match(p, '🔥🔥🔥'))).toHaveLength(0);
	expect(ids(s.search('samsung', 'ru'))).toBe('a');
	expect(list.filter((p) => s.match(p, ''))).toHaveLength(3);
	expect(s.search('   ', 'ru')).toEqual([]);
});

test('finds across alphabets, languages, synonyms and category names', () => {
	const s = createSearch(list, cats);
	expect(ids(s.search('divan', 'ru'))).toBe('c');   // латиницей по русскому названию
	expect(ids(s.search('диван', 'uz'))).toBe('c');   // кириллицей по узбекскому
	expect(ids(s.search('sofa', 'ru'))).toBe('c');    // английское название
	expect(ids(s.search('самсунг', 'ru'))).toBe('a'); // синоним бренда
	expect(ids(s.search('мебель', 'ru'))).toBe('c');  // название категории
	expect(ids(s.search('угловой милан', 'ru'))).toBe('c'); // все слова запроса
	expect(s.search('диван самсунг', 'ru')).toEqual([]);
});

test('does not write into products and survives odd input', () => {
	const frozen = list.map((p) => Object.freeze({ ...p }));
	const s = createSearch(frozen, cats);
	expect(() => s.search('divan', 'ru')).not.toThrow();
	expect(Object.keys(frozen[0])).not.toContain('_searchCorpus');
	expect(() => s.search("o'zbek ' \" < > & %00 " + 'x'.repeat(5000), 'en')).not.toThrow();
});

test('title match on the page language ranks first', () => {
	const two = [
		product('brand', 'Divan', 'x', 'Кресло', 'Kreslo', 'Chair'),
		product('title', 'Other', 'x', 'Диван', 'Divan', 'Sofa')
	];
	expect(ids(createSearch(two, cats).search('divan', 'uz'))).toBe('title,brand');
});

test('normalizeSearchText', () => {
	expect(normalizeSearchText('  Oʻzbek  DIVAN!! ')).toBe('o zbek divan');
	expect(normalizeSearchText("O‘zbek")).toBe("o'zbek");
	expect(normalizeSearchText(null)).toBe('');
});
```

Ожидаемые значения в последнем тесте взяты из поведения старой функции: перед фиксацией сверить их, выполнив старую `normalizeSearchText` в Node (`vm`, как в `tests/frontend.test.js`); при расхождении править тест, а не поведение.

- [ ] **Step 2:** `npm --prefix web run test:unit` → FAIL: модуля нет.
- [ ] **Step 3: Реализовать** переносом, без изменения таблиц и порядка шагов.
- [ ] **Step 4:** `npm --prefix web run test:unit && npm --prefix web run check` → 37 тестов Vitest, 0 ошибок.
- [ ] **Step 5: Commit** — `git commit -m "Port multilingual search without shared state"`.

---

### Task 4: Новые тексты и страница 404

**Files:**
- Create: `web/src/lib/i18n/extra/ru.ts`, `uz.ts`, `en.ts`, `web/src/lib/i18n/dictionaries.test.ts`, `web/tests/not-found.spec.ts`
- Modify: `web/src/lib/i18n/index.ts` (`loadDict` сливает словарь и дополнение), `web/src/lib/i18n/index.test.ts` (число ключей), `web/src/lib/i18n/detect.ts`, `web/src/hooks.server.ts`, `web/src/routes/+layout.ts`, `web/src/routes/+error.svelte`

**Interfaces:**
- Produces: `langFromPath(pathname: string): Lang | null` в `#lib/i18n/detect.ts` — язык из первого сегмента пути. `hooks.server.ts` и корневой `+layout.ts` берут язык так: параметр адреса → `langFromPath` → `ru`.
- Новые ключи (значения — ниже). `loadDict(lang)` возвращает 254 ключа.

| Ключ | ru | uz | en |
|---|---|---|---|
| `meta.home.title` | ArzonOL — агрегатор цен на мебель, технику и стройматериалы в Узбекистане | ArzonOL — O‘zbekistonda mebel, texnika va qurilish materiallari narxlari agregatori | ArzonOL — price comparison for furniture, appliances and building materials in Uzbekistan |
| `meta.home.description` | Сравните цены маркетплейсов Узбекистана на мебель, технику и стройматериалы и найдите самое выгодное предложение. | O‘zbekiston marketpleyslaridagi mebel, texnika va qurilish materiallari narxlarini taqqoslang va eng foydali taklifni toping. | Compare marketplace prices in Uzbekistan on furniture, appliances and building materials and find the best offer. |
| `meta.category.title` | {name} — цены в Узбекистане \| ArzonOL | {name} — O‘zbekistondagi narxlar \| ArzonOL | {name} — prices in Uzbekistan \| ArzonOL |
| `meta.category.description` | {name}: сравнение цен маркетплейсов Узбекистана на ArzonOL. | {name}: O‘zbekiston marketpleyslari narxlarini ArzonOL’da taqqoslang. | {name}: compare marketplace prices in Uzbekistan on ArzonOL. |
| `meta.search.title` | Поиск: {q} \| ArzonOL | Qidiruv: {q} \| ArzonOL | Search: {q} \| ArzonOL |
| `notFound.title` | Страница не найдена | Sahifa topilmadi | Page not found |
| `notFound.text` | Такой страницы нет. Возможно, ссылка устарела. | Bunday sahifa yo‘q. Havola eskirgan bo‘lishi mumkin. | This page does not exist. The link may be outdated. |
| `notFound.home` | На главную | Bosh sahifaga | Go to home page |

(В таблице `\|` — это знак `|`.)

- Страница ошибки: при статусе 404 — `div.boot-error#not-found` с `notFound.title` в `<h1>`, `notFound.text` и ссылкой `a.btn.btn--primary` на `/{lang}`; кнопки повтора нет. При остальных статусах — как сейчас.

- [ ] **Step 1: Падающие тесты.**

`dictionaries.test.ts` — закрывает замечание проверки этапа 0: пока живы обе витрины, словари не должны разойтись.

```ts
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { expect, test } from 'vitest';
import { loadDict } from './index.ts';
import en from './en.ts';
import ru from './ru.ts';
import uz from './uz.ts';

test('generated dictionaries equal the old storefront dictionary', () => {
	const context = vm.createContext({ localStorage: { getItem: () => null, setItem() {} }, navigator: { language: 'ru' }, document: { documentElement: {} }, Intl });
	vm.runInContext(readFileSync('../frontend/assets/js/i18n.js', 'utf8') + ';globalThis.T = TRANSLATIONS;', context);
	const old = JSON.parse(JSON.stringify((context as unknown as { T: Record<string, unknown> }).T));
	expect({ ru, uz, en }).toEqual(old);
});

test('extra keys exist in all three languages and never shadow old ones', async () => {
	const extra = ['meta.home.title', 'meta.home.description', 'meta.category.title', 'meta.category.description', 'meta.search.title', 'notFound.title', 'notFound.text', 'notFound.home'];
	for (const [lang, generated] of [['ru', ru], ['uz', uz], ['en', en]] as const) {
		const dict = await loadDict(lang);
		expect(Object.keys(dict)).toHaveLength(254);
		for (const key of extra) {
			expect(typeof dict[key], `${lang} ${key}`).toBe('string');
			expect(key in generated, key).toBe(false);
		}
	}
});
```

В `index.test.ts` заменить ожидание 246 ключей на 254.

`not-found.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('404 keeps the language of the address and offers the way home', async ({ page }) => {
	const response = await page.goto('/uz/no-such-page');
	expect(response!.status()).toBe(404);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await expect(page.locator('#not-found h1')).toHaveText('Sahifa topilmadi');
	await expect(page.locator('#boot-retry')).toHaveCount(0);
	await page.click('#not-found a');
	await expect(page).toHaveURL(/\/uz$/);
});

test('404 without a language is Russian', async ({ request }) => {
	const response = await request.get('/de');
	expect(response.status()).toBe(404);
	const html = await response.text();
	expect(html).toContain('<html lang="ru"');
	expect(html).toContain('Страница не найдена');
});
```

- [ ] **Step 2:** `npm --prefix web run test:unit; npm --prefix web run test:e2e` → FAIL: 246 ключей; на 404 — текст «Не удалось загрузить каталог».
- [ ] **Step 3: Реализовать.**
- [ ] **Step 4:** все проверки → 39 тестов Vitest, 34 сквозных.
- [ ] **Step 5: Commit** — `git commit -m "Add page texts and a proper 404 page in the visitor's language"`.

---

### Task 5: Карточка и главная

**Files:**
- Create: `web/src/lib/catalog/card.ts`, `web/src/lib/catalog/home.ts`, `web/src/lib/catalog/card.test.ts`, `web/src/lib/catalog/home.test.ts`, `web/src/lib/components/Stars.svelte`, `Card.svelte`, `Scroller.svelte`, `Hero.svelte`, `CategoryPills.svelte`, `CatsGrid.svelte`, `HomeSections.svelte`, `Partners.svelte`, `web/tests/home.spec.ts`
- Modify: `web/src/routes/[lang=lang]/+page.svelte`, `web/src/app.css` (если строке цены гостя нужны правила)

**Interfaces:**
- Consumes: `useCatalog()`, `useI18n()`, `sortAndFilter`, `DEFAULT_FILTERS`, `lowestPrice`, `inStockCount`, `offersCount`.
- Produces:

```ts
// #lib/catalog/card.ts
export function firstGrapheme(value: unknown): string; // перенос из frontend/assets/js/api.js, строка 68
export function inkOn(hex: string): '#000000' | '#ffffff'; // перенос из app.js, строка 587
export interface ShopDot { id: string; name: string; color: string; letter: string; out: boolean }
export interface TagView { price: number | null; shops: ShopDot[]; inStock: number; total: number }
export function tagView(product: Product, platforms: Platform[]): TagView;
// #lib/catalog/home.ts
export const SECTIONS: readonly string[];       // ['mebel','qurilish','texnika'] — data.js, строка 124
export const CONSTELLATION: readonly { id: string; kind: 'bare' | 'card'; w: number }[]; // data.js, строки 126–139
export const PARTNERS: readonly { id: string; kind: 'market' | 'brand'; name: string; color: string }[]; // data.js, строки 141–157
export interface HomeSection { category: Category; items: Product[] }
export function homeSections(products: Product[], categories: Category[], filters: ViewFilters): HomeSection[];
export function bestsellers(products: Product[], filters: ViewFilters): Product[]; // первые 8 после sortAndFilter
export function constellation(products: Product[]): { product: Product; kind: 'bare' | 'card'; w: number }[];
```

- `tagView`: `price` — `lowestPrice`; `shops` — в порядке `availability`; неизвестная площадка — имя равно id, цвет `#787574`; `total` — длина `availability`, а если она пуста — `offersCount`.
- `homeSections` пропускает раздел, категории которого нет в справочнике; `constellation` пропускает id, которого нет в каталоге.
- `Card.svelte`: свойства `product: Product`, `rank?: number`. Разметка — `cardHTML` (`app.js`, строки 384–404) и `tagHTML` (338–382). Ценник гостя — решение 1: `div.tag.tag--guest` с `div.tag__price` (разметка и порядок слов как в ветке вошедшего, строки 373–376, включая `style="--len:…"` и узбекский порядок), затем `div.tag__avail` со значками и `div.tag__legend`. Без цены — `div.tag.tag--locked` с `div.tag__lock` и текстом `sheet.outOfStock`. `button.fav` и `button.card__open` — без обработчиков (решение 6).
- `Hero.svelte` в этой задаче — «созвездие» (`orbitHTML`, строки 309–326; набор выводится дважды, второй — с `tabindex="-1" aria-hidden="true"`), заголовок и подзаголовок; поиск добавит задача 8. Главная: `Hero` с `CategoryPills` внутри, затем в `div.page` — `CatsGrid` и `HomeSections`, затем `Partners` (порядок и обёртки — `frontend/index.html`, строки 275–548; панель фильтров добавит задача 6).
- Категории везде — ссылки: `a.pill`, `a.cat` с `href="/{lang}/category/{id}"` и прежними `data-cat` (разметка — `renderCategories`, строки 520–538).
- `Scroller.svelte`: разметка `railHTML` (579–585), поведение `initScroller` (616–636).

- [ ] **Step 1: Падающие тесты логики.**

`card.test.ts`:

```ts
import { expect, test } from 'vitest';
import type { Platform, Product } from '../types.ts';
import { firstGrapheme, inkOn, tagView } from './card.ts';

const platforms: Platform[] = [{ id: 'uzum', name: 'Uzum Market', color: '#7000ff', site_url: '' }];
const base: Product = { id: 'p', cat: 'x', brand: 'B', title: { ru: 'т', uz: 't', en: 't' }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [], minPrice: 900, offersCount: 3, availability: [], offers: [], history: [] };

test('guest tag: lowest price, shops in the given order, stock count', () => {
	const view = tagView({ ...base, availability: [{ platform: 'uzum', inStock: true }, { platform: 'ghost', inStock: false }] }, platforms);
	expect(view.price).toBe(900);
	expect(view.shops).toEqual([
		{ id: 'uzum', name: 'Uzum Market', color: '#7000ff', letter: 'U', out: false },
		{ id: 'ghost', name: 'ghost', color: '#787574', letter: 'g', out: true }
	]);
	expect([view.inStock, view.total]).toEqual([1, 2]);
});

test('odd products still give a tag', () => {
	expect(tagView({ ...base, minPrice: null }, platforms).price).toBeNull();
	expect(tagView(base, platforms)).toMatchObject({ shops: [], inStock: 0, total: 3 });
	expect(tagView(base, [])).toMatchObject({ total: 3 });
});

test('helpers', () => {
	expect(firstGrapheme('🦊 Fox')).toBe('🦊');
	expect(firstGrapheme('  Olcha')).toBe('O');
	expect(firstGrapheme(null)).toBe('');
	expect(inkOn('#111827')).toBe('#ffffff');
	expect(inkOn('#ffd400')).toBe('#000000');
});
```

`home.test.ts`:

```ts
import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { DEFAULT_FILTERS } from './view.ts';
import { CONSTELLATION, PARTNERS, SECTIONS, bestsellers, constellation, homeSections } from './home.ts';

const cat = (id: string): Category => ({ id, icon: '#000', glyph: 'g', label: { ru: id, uz: id, en: id }, hint: { ru: '', uz: '', en: '' } });
const product = (id: string, c: string, minPrice: number | null): Product => ({ id, cat: c, brand: 'B', title: { ru: id, uz: id, en: id }, rating: 0, reviews: 0, sold: 0, image: '', thumbs: [], minPrice, offersCount: 0, availability: [], offers: [], history: [] });

test('constants are the old ones', () => {
	expect(SECTIONS).toEqual(['mebel', 'qurilish', 'texnika']);
	expect(CONSTELLATION).toHaveLength(12);
	expect(CONSTELLATION[0]).toEqual({ id: 'f01', kind: 'bare', w: 132 });
	expect(PARTNERS.filter((p) => p.kind === 'market')).toHaveLength(8);
	expect(PARTNERS.filter((p) => p.kind === 'brand')).toHaveLength(7);
});

test('sections follow the fixed order, are sorted, and skip unknown categories', () => {
	const products = [product('t1', 'texnika', 5), product('m2', 'mebel', 9), product('m1', 'mebel', 3)];
	const sections = homeSections(products, [cat('texnika'), cat('mebel')], DEFAULT_FILTERS);
	expect(sections.map((s) => s.category.id)).toEqual(['mebel', 'texnika']);
	expect(sections[0].items.map((p) => p.id)).toEqual(['m1', 'm2']);
	expect(homeSections(products, [], DEFAULT_FILTERS)).toEqual([]);
});

test('a category without products still gets an empty section', () => {
	expect(homeSections([], [cat('mebel')], DEFAULT_FILTERS)).toEqual([{ category: cat('mebel'), items: [] }]);
});

test('bestsellers are the first eight; constellation skips missing products', () => {
	const many = Array.from({ length: 12 }, (_, i) => product('p' + i, 'mebel', i + 1));
	expect(bestsellers(many, DEFAULT_FILTERS).map((p) => p.id)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
	expect(constellation([product('f01', 'mebel', 1)])).toEqual([{ product: product('f01', 'mebel', 1), kind: 'bare', w: 132 }]);
	expect(constellation([])).toEqual([]);
});
```

- [ ] **Step 2: Падающие сквозные тесты** `home.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
const digits = (text: string | null) => (text ?? '').replace(/\D/g, '');

test('server html carries products and the lowest price', async ({ request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const f01 = products.find((p: { id: string }) => p.id === 'f01');
	const html = await (await request.get('/ru')).text();
	expect(html).toContain('Угловой диван «Милан»');
	expect(html).toContain('data-id="f01"');
	expect(html.replace(/[\s  ]/g, '')).toContain(`>${f01.minPrice}<`);
	expect(html).not.toContain('Цены после входа');
});

test('home has the old blocks', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/ru');
	await expect(page.locator('h1.wordmark')).toBeVisible();
	await expect(page.locator('#constellation .orbit')).toHaveCount(24);
	await expect(page.locator('#constellation .orbit[aria-hidden="true"]')).toHaveCount(12);
	await expect(page.locator('#categories a.pill')).toHaveCount(3);
	await expect(page.locator('#cats-grid a.cat')).toHaveCount(3);
	await expect(page.locator('#cats-grid a.cat').first()).toHaveAttribute('href', '/ru/category/mebel');
	await expect(page.locator('#sections > .section')).toHaveCount(4);
	await expect(page.locator('#sections > .section').last().locator('.card')).toHaveCount(8);
	await expect(page.locator('#sections > .section').last().locator('.card__rank')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8']);
	await expect(page.locator('#partners-groups .partners__group').first().locator('.brand-chip')).toHaveCount(8);
	await expect(page.locator('#partners-groups .partners__group').last().locator('.brand-chip')).toHaveCount(7);
	await expect(page.locator('footer.footer')).not.toHaveClass(/is-compact/);
	expect(errors).toEqual([]); // в том числе нет нарушений CSP от style="--shop:…"
});

test('guest card: price, shops by name, stock legend', async ({ page, request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const { platforms } = await (await request.get(`${API}/api/catalog`)).json();
	const f01 = products.find((p: { id: string }) => p.id === 'f01');
	const name = (id: string) => platforms.find((p: { id: string }) => p.id === id).name;
	await page.goto('/ru');
	const card = page.locator('.card[data-id="f01"]').first();
	expect(digits(await card.locator('.tag__num').textContent())).toBe(String(f01.minPrice));
	await expect(card.locator('.tag__price')).toHaveText(/^\s*от.*сум\s*$/);
	expect(await card.locator('.tag__shop').evaluateAll((els) => els.map((el) => el.getAttribute('title'))))
		.toEqual(f01.availability.map((a: { platform: string }) => name(a.platform)));
	const inStock = f01.availability.filter((a: { inStock: boolean }) => a.inStock).length;
	await expect(card.locator('.tag__legend')).toContainText(`${inStock}`);
	await expect(card.locator('.tag__lock')).toHaveCount(0);
});

test('uzbek puts the word after the price', async ({ page }) => {
	await page.goto('/uz');
	await expect(page.locator('.card[data-id="f01"] .tag__price').first()).toHaveText(/so'm\s*dan\s*$/);
});

test('scroller arrows move the rail', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/ru');
	const scroller = page.locator('#sections .scroller').first();
	await expect(scroller.locator('[data-scroll="-1"]')).toBeDisabled();
	await scroller.locator('[data-scroll="1"]').click();
	await expect.poll(() => scroller.locator('.scroller__track').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	await expect(scroller.locator('[data-scroll="-1"]')).toBeEnabled();
});
```

- [ ] **Step 3:** `npm --prefix web run test:unit; npm --prefix web run test:e2e` → FAIL: модулей нет; на главной нет товаров.
- [ ] **Step 4: Реализовать.** Строку цены гостя сверить глазами с ценником вошедшего в старой витрине (`npm run dev`, вход демо-пользователем из README): шрифт, размер, цвет, расстояния. Нужные правила для `.tag--guest` — в `web/src/app.css`.
- [ ] **Step 5:** все проверки → 46 тестов Vitest, 39 сквозных.
- [ ] **Step 6: Commit** — `git commit -m "Render the home page with product rails and the guest price"`.

---

### Task 6: Сортировка и фильтры

**Files:**
- Create: `web/src/lib/state/filters.svelte.ts`, `web/src/lib/components/ControlsBar.svelte`, `web/tests/controls.spec.ts`
- Modify: `web/src/lib/components/HomeSections.svelte`, `web/src/routes/[lang=lang]/+page.svelte`, `web/src/routes/[lang=lang]/+layout.svelte` (вызов `filters.init()`)

**Interfaces:**
- Consumes: `ViewFilters`, `effectiveSort`, `readStored`, `writeStored`.
- Produces:

```ts
// #lib/state/filters.svelte.ts
export const filters: {
	readonly sort: SortKey;          // уже после effectiveSort для гостя
	readonly inStockOnly: boolean;
	readonly platform: string | null;
	readonly value: ViewFilters;
	init(): void;                    // читает arzonol:sort, запасной ключ bozor:sort
	setSort(sort: SortKey): void;    // сохраняет в arzonol:sort (JSON)
	toggleStock(): void;
	togglePlatform(id: string): void; // повторный выбор снимает фильтр
	reset(): void;                   // снимает «в наличии» и площадку, сортировку не трогает
};
```

- «В наличии» и площадка живут, пока открыта вкладка, и переживают переходы между страницами; в `localStorage` не пишутся (как сейчас).
- `ControlsBar.svelte`: разметка `frontend/index.html`, строки 316–343, и `renderPlatformFilterChips` (`app.js`, строки 440–445). У гостя `option[value="savingsDesc"]` отключена.
- Ленты главной и подборка «хиты» строятся с `filters.value`.

- [ ] **Step 1: Падающие сквозные тесты** `controls.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
type P = { id: string; cat: string; rating: number; minPrice: number | null; availability: { platform: string; inStock: boolean }[] };
const sectionIds = (page: Page, index: number) =>
	page.locator('#sections > .section').nth(index).locator('.card').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));
const catalogue = async (request: import('@playwright/test').APIRequestContext): Promise<P[]> =>
	(await (await request.get(`${API}/api/products`)).json()).products;

test('default order is cheapest first; savings sort is closed to guests', async ({ page, request }) => {
	const mebel = (await catalogue(request)).filter((p) => p.cat === 'mebel');
	const expected = [...mebel].sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity)).map((p) => p.minPrice);
	await page.goto('/ru');
	await expect(page.locator('#sort-select')).toHaveValue('priceAsc');
	await expect(page.locator('#sort-select option[value="savingsDesc"]')).toBeDisabled();
	await expect(page.locator('#sort-select option[value="priceAsc"]')).toBeEnabled();
	const ids = await sectionIds(page, 0);
	expect(ids.map((id) => mebel.find((p) => p.id === id)!.minPrice)).toEqual(expected);
});

test('sort choice reorders the rails and is remembered', async ({ page, request }) => {
	const mebel = (await catalogue(request)).filter((p) => p.cat === 'mebel');
	await page.goto('/ru');
	await page.selectOption('#sort-select', 'ratingDesc');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:sort'))).toBe('"ratingDesc"');
	const ratings = (await sectionIds(page, 0)).map((id) => mebel.find((p) => p.id === id)!.rating);
	expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
	await page.reload();
	await expect(page.locator('#sort-select')).toHaveValue('ratingDesc');
});

test('stock and shop filters narrow the rails and survive navigation', async ({ page, request }) => {
	const mebel = (await catalogue(request)).filter((p) => p.cat === 'mebel');
	await page.goto('/ru');
	await page.click('#filter-stock');
	await expect(page.locator('#filter-stock')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#filter-stock')).toHaveClass(/is-active/);
	expect(await sectionIds(page, 0)).toHaveLength(mebel.filter((p) => p.availability.some((a) => a.inStock)).length);
	await page.click('[data-platform-filter="uzum"]');
	await expect(page.locator('[data-platform-filter="uzum"]')).toHaveClass(/is-active/);
	const withUzum = mebel.filter((p) => p.availability.some((a) => a.platform === 'uzum' && a.inStock));
	expect((await sectionIds(page, 0)).sort()).toEqual(withUzum.map((p) => p.id).sort());
	await page.click('#topnav .topnav__logo');
	await expect(page.locator('#filter-stock')).toHaveAttribute('aria-pressed', 'true');
	await page.click('[data-platform-filter="uzum"]');
	await expect(page.locator('[data-platform-filter="uzum"]')).not.toHaveClass(/is-active/);
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /stock|platform/i.test(k)))).toEqual([]);
});

test('junk or closed sort in storage falls back without being overwritten', async ({ browser }) => {
	for (const stored of ['"hack"', '42', '{bad', '"savingsDesc"']) {
		const context = await browser.newContext();
		await context.addInitScript((value) => localStorage.setItem('arzonol:sort', value), stored);
		const page = await context.newPage();
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.goto('/ru');
		await expect(page.locator('#sort-select')).toHaveValue('priceAsc');
		expect(await page.evaluate(() => localStorage.getItem('arzonol:sort'))).toBe(stored);
		expect(errors, stored).toEqual([]);
		await context.close();
	}
});

test('the old key bozor:sort is still read', async ({ browser }) => {
	const context = await browser.newContext();
	await context.addInitScript(() => localStorage.setItem('bozor:sort', '"popularDesc"'));
	const page = await context.newPage();
	await page.goto('/ru');
	await expect(page.locator('#sort-select')).toHaveValue('popularDesc');
	await context.close();
});
```

- [ ] **Step 2:** `npm --prefix web run test:e2e` → FAIL: нет `#sort-select`.
- [ ] **Step 3: Реализовать.**
- [ ] **Step 4:** все проверки → 46 тестов Vitest, 44 сквозных.
- [ ] **Step 5: Commit** — `git commit -m "Add sorting and quick filters to the catalogue"`.

---

### Task 7: Страницы категории и поиска

**Files:**
- Create: `web/src/lib/components/Results.svelte`, `web/src/routes/[lang=lang]/category/[id]/+page.ts`, `+page.svelte`, `web/src/routes/[lang=lang]/search/+page.ts`, `+page.svelte`, `web/tests/results.spec.ts`
- Modify: `web/src/lib/components/Footer.svelte` (класс `is-compact` везде, кроме главной), `Rail.svelte` (`aria-current="page"` у активной вкладки), `CategoryPills.svelte`, `TopNav.svelte`

**Interfaces:**
- Consumes: `useCatalog()`, `createSearch`, `sortAndFilter`, `truncateMiddle`, `filters`, `Card`, `Hero`, `ControlsBar`, `Partners`.
- Produces:
  - `category/[id]/+page.ts`: `load` берёт справочники из данных родительского макета; неизвестный `id` → `error(404, 'not-found')`; возвращает `{ categoryId: string }`.
  - `search/+page.ts`: `load` читает первый параметр `q`, обрезает пробелы; пусто → `redirect(307, '/{lang}')`; возвращает `{ query: string }`.
  - `Results.svelte`: свойства `title: string`, `fullTitle: string`, `found: Product[]` (до быстрых фильтров). Разметка — `frontend/index.html`, строки 345–364, и `renderResults` (`app.js`, строки 721–739): `section.results.section#results[aria-live=polite]`, `h2#results-title[tabindex=-1]` (атрибут `title` — полный текст, если заголовок обрезан), ссылка сброса `a.section__reset[data-reset]` на `/{lang}`, `span#results-count`, `div.grid#results-grid`. Кнопка `#results-clear` есть и скрыта.
  - Пустые состояния — `applyView` (`app.js`, строки 686–696): фильтры убрали всё найденное → `div.empty.empty--action` с `empty.filtered` и `button[data-reset-filters]`; нажатие вызывает `filters.reset()` и переводит фокус на `#results-title`. Иначе `p.empty` с `empty.search`.
- Состав страниц (как в старой витрине при выбранной категории или запросе): `Hero`, панель фильтров, `Results`, `Partners`; блоков `#cats` и `#sections` нет.
- Заголовок категории — её название; заголовок поиска — `«запрос»`, запрос обрезан `truncateMiddle(…, 40)`.
- Активная категория: её `a.pill` и ссылка в шапке получают `is-active` (у `pill` ещё `aria-pressed="true"`), а `href` активной `pill` ведёт на `/{lang}` — повторное нажатие снимает категорию, как сейчас.
- Прокрутка — решение 5. Правило `revealResults` (`app.js`, строки 746–753): после перехода внутри сайта на страницу категории или поиска список прокручивается к началу, если его верх не находится между шапкой и серединой экрана. Плавность — по `prefers-reduced-motion`.

- [ ] **Step 1: Падающие сквозные тесты** `results.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
type P = { id: string; cat: string; availability: { platform: string; inStock: boolean }[] };

test('category page comes from the server with its products', async ({ page, request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const count = products.filter((p: P) => p.cat === 'mebel').length;
	const html = await (await request.get('/ru/category/mebel')).text();
	expect(html).toContain('Угловой диван «Милан»');
	await page.goto('/ru/category/mebel');
	await expect(page.locator('#results-title')).toHaveText('Мебель');
	await expect(page.locator('#results-grid .card')).toHaveCount(count);
	await expect(page.locator('#results-count')).toContainText(String(count));
	await expect(page.locator('#sections, #cats')).toHaveCount(0);
	await expect(page.locator('h1.wordmark')).toBeVisible();
	await expect(page.locator('footer.footer')).toHaveClass(/is-compact/);
	await expect(page.locator('#categories a.pill[data-cat="mebel"]')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('#categories a.pill[data-cat="mebel"]')).toHaveAttribute('href', '/ru');
	await expect(page.locator('#topnav-cats .topnav__link.is-active')).toHaveText('Мебель');
});

test('phone bottom bar marks the catalogue tab', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru/category/mebel');
	await expect(page.locator('#rail [data-open-catalog]')).toHaveClass(/is-active/);
	await expect(page.locator('#rail [data-open-catalog]')).toHaveAttribute('aria-current', 'page');
	await expect(page.locator('#rail [data-nav="home"]')).not.toHaveAttribute('aria-current', 'page');
});

test('unknown categories are 404', async ({ request }) => {
	for (const path of ['/ru/category/nope', '/ru/category/mebel/extra', '/ru/category/%00', '/ru/category/' + 'x'.repeat(500)])
		expect((await request.get(path)).status(), path).toBe(404);
});

test('search page comes from the server with results; transliteration works', async ({ page, request }) => {
	const html = await (await request.get('/ru/search?q=divan')).text();
	expect(html).toContain('Угловой диван «Милан»');
	await page.goto('/ru/search?q=divan');
	await expect(page.locator('#results-title')).toHaveText('«divan»');
	await expect(page.locator('#results-grid .card[data-id="f01"]')).toBeVisible();
	await page.click('#results [data-reset]');
	await expect(page).toHaveURL(/\/ru$/);
});

test('empty query goes home', async ({ page }) => {
	for (const path of ['/ru/search', '/ru/search?q=', '/ru/search?q=%20%20']) {
		await page.goto(path);
		await expect(page, path).toHaveURL(/\/ru$/);
	}
});

test('odd queries neither break the page nor run as html', async ({ page, request }) => {
	for (const q of ['🔥🔥🔥', '!!!', 'x'.repeat(2000), '%', "f01'--"]) {
		const response = await request.get('/ru/search?q=' + encodeURIComponent(q));
		expect(response.status(), q.slice(0, 20)).toBe(200);
	}
	expect((await request.get('/ru/search?q=a&q=b')).status()).toBe(200);

	await page.goto('/ru/search?q=' + encodeURIComponent('🔥🔥🔥'));
	await expect(page.locator('#results-grid .empty')).toHaveText('Ничего не нашлось. Попробуйте другой бренд или категорию.');
	await expect(page.locator('#results-count')).toContainText('0');

	let alerted = false;
	page.on('dialog', (dialog) => { alerted = true; void dialog.dismiss(); });
	await page.goto('/ru/search?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
	await expect(page.locator('#results-title')).toContainText('<img src=x');
	await expect(page.locator('#results img[src="x"]')).toHaveCount(0);
	expect(alerted).toBe(false);
});

test('a long query is cut in the middle and does not widen the page', async ({ page }) => {
	const q = 'https://example.com/' + 'a'.repeat(150) + '/end';
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru/search?q=' + encodeURIComponent(q));
	const title = (await page.locator('#results-title').textContent())!;
	expect([...title]).toHaveLength(42); // 40 знаков запроса и кавычки
	expect(title).toContain('…');
	await expect(page.locator('#results-title')).toHaveAttribute('title', `«${q}»`);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('filters that hide everything say so and can be reset', async ({ page, request }) => {
	const { products } = await (await request.get(`${API}/api/products`)).json();
	const { platforms } = await (await request.get(`${API}/api/catalog`)).json();
	const mebel = products.filter((p: P) => p.cat === 'mebel');
	const absent = platforms.find((pl: { id: string }) => !mebel.some((p: P) => p.availability.some((a) => a.platform === pl.id && a.inStock)));
	test.skip(!absent, 'в тестовом каталоге каждая площадка продаёт мебель');
	await page.goto('/ru/category/mebel');
	await page.click(`[data-platform-filter="${absent.id}"]`);
	await expect(page.locator('#results-grid .empty--action .empty__text')).toHaveText('С выбранными фильтрами ничего не нашлось.');
	await page.click('[data-reset-filters]');
	await expect(page.locator('#results-grid .card')).toHaveCount(mebel.length);
	await expect(page.locator('#results-title')).toBeFocused();
});

test('in-app navigation scrolls to the list; a direct visit starts at the top', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/ru/category/mebel');
	expect(await page.evaluate(() => scrollY)).toBe(0);
	await page.goto('/ru');
	await page.locator('#cats-grid a.cat[data-cat="texnika"]').click();
	await expect(page).toHaveURL(/\/ru\/category\/texnika$/);
	await expect.poll(async () => (await page.locator('#results').boundingBox())!.y).toBeLessThan(400);
	expect((await page.locator('#results').boundingBox())!.y).toBeGreaterThanOrEqual(0);
});

test('switching language keeps the page', async ({ page }) => {
	await page.goto('/ru/category/mebel');
	await page.click('.lang__btn[data-lang="uz"]');
	await expect(page).toHaveURL(/\/uz\/category\/mebel$/);
	await expect(page.locator('#results-title')).toHaveText('Mebel');
	await page.goto('/ru/search?q=divan');
	await page.click('.lang__btn[data-lang="en"]');
	await expect(page).toHaveURL(/\/en\/search\?q=divan$/);
});
```

- [ ] **Step 2:** `npm --prefix web run test:e2e` → FAIL: адреса категории и поиска отвечают 404.
- [ ] **Step 3: Реализовать.**
- [ ] **Step 4:** все проверки → 46 тестов Vitest, 55 сквозных (один может быть пропущен условием `test.skip`).
- [ ] **Step 5: Commit** — `git commit -m "Add category and search result pages"`.

---

### Task 8: Поле поиска и подсказки

**Files:**
- Create: `web/src/lib/state/search.svelte.ts`, `web/src/lib/state/search.test.ts`, `web/src/lib/components/SearchBox.svelte`, `web/tests/search-box.spec.ts`
- Modify: `web/src/lib/components/Hero.svelte`, `TopNav.svelte` (разметка поиска заменяется на `SearchBox`), `web/src/routes/[lang=lang]/+layout.svelte`

**Interfaces:**
- Consumes: `createSearch`, `useCatalog()`, `lowestPrice`, `readStored`, `writeStored`.
- Produces:

```ts
// #lib/state/search.svelte.ts
export const RECENT_KEY: 'arzonol:recent-searches';
export function readRecent(storage?: Pick<Storage, 'getItem'>): string[]; // только при arzonol:cookies = "accept"; только строки, не больше 5
export function withRecent(list: string[], query: string): string[];      // запрос первым, без повторов (без учёта регистра), не больше 5
export const searchBox: { query: string }; // общий текст обоих полей; на страницах без запроса — ''
```

- `SearchBox.svelte`: свойство `variant: 'hero' | 'top'`. Идентификаторы и разметка — `frontend/index.html`: строки 290–311 для `hero` (`#search-form`, `#q`, `#search-clear`, `#suggest`, `#search-hint`), строки 197–216 для `top` (`#search-form-top`, `#q-top`, `#search-clear-top`, `#suggest-top`).
- Поведение — перенос из `app.js`: подсказки `renderSuggest` (строки 778–815: пустое поле — недавние запросы и 4 популярных по `sold`; текст — до 6 найденных; ничего — `suggest.nothing` и популярные), цена в подсказке — `formatPriceFrom(lowestPrice)` или «Нет в наличии»; комбобокс `setActiveOption`/`moveActiveOption` (828–853); клавиатура и фокус `wireSearch` (2816–2890); клавиша `/` (3621–3624); появление поиска в шапке `watchHeroSearch` (2892–2917: классы `is-visible` у `#topnav-search` и `has-search-visible` у шапки); короткий плейсхолдер `fitSearchPlaceholders` (2794–2804).
- Отправка формы: непустой запрос → переход на `/{lang}/search?q=…`; пустой → на `/{lang}`. Кнопка очистки стирает текст, возвращает на `/{lang}` и оставляет фокус в поле.
- После отправки непустого запроса: `rememberSearch` (только при согласии «Принять всё») и `POST /api/analytics/search` с телом `{ query, results, lang }`, где `results` — число найденного; ошибка запроса не мешает переходу.
- Выбор подсказки — решение 6: до этапа 2 ищет название товара на языке страницы.
- На странице поиска оба поля показывают запрос из адреса.

- [ ] **Step 1: Падающие тесты логики** `search.test.ts`:

```ts
import { expect, test } from 'vitest';
import { readRecent, withRecent } from './search.svelte.ts';

const fake = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });

test('recent searches need consent and survive junk', () => {
	const list = '["divan","<b>x</b>"]';
	expect(readRecent(fake({ 'arzonol:cookies': '"accept"', 'arzonol:recent-searches': list }))).toEqual(['divan', '<b>x</b>']);
	expect(readRecent(fake({ 'arzonol:cookies': '"reject"', 'arzonol:recent-searches': list }))).toEqual([]);
	expect(readRecent(fake({ 'arzonol:recent-searches': list }))).toEqual([]);
	for (const junk of ['{bad', '"text"', '42', '{"a":1}', 'null'])
		expect(readRecent(fake({ 'arzonol:cookies': '"accept"', 'arzonol:recent-searches': junk })), junk).toEqual([]);
	expect(readRecent(fake({ 'arzonol:cookies': '"accept"', 'arzonol:recent-searches': '["a",1,null,{"x":1},"b","c","d","e","f"]' })))
		.toEqual(['a', 'b', 'c', 'd', 'e']);
});

test('withRecent puts the query first, drops repeats and keeps five', () => {
	expect(withRecent(['a', 'b'], 'c')).toEqual(['c', 'a', 'b']);
	expect(withRecent(['Divan', 'b'], 'divan')).toEqual(['divan', 'b']);
	expect(withRecent(['1', '2', '3', '4', '5'], '6')).toEqual(['6', '1', '2', '3', '4']);
});
```

- [ ] **Step 2: Падающие сквозные тесты** `search-box.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', localStorage.getItem('arzonol:cookies') ?? '"reject"'));
});

test('empty field suggests popular products', async ({ page }) => {
	await page.goto('/ru');
	await page.focus('#q');
	await expect(page.locator('#suggest')).toBeVisible();
	await expect(page.locator('#q')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#suggest .suggest__item')).toHaveCount(4);
	await expect(page.locator('#suggest .suggest__chip')).toHaveCount(0);
});

test('typing suggests matches; keyboard walks them', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	const items = page.locator('#suggest .suggest__item');
	expect(await items.count()).toBeGreaterThan(0);
	expect(await items.count()).toBeLessThanOrEqual(6);
	await expect(items.first()).toContainText('иван');
	await expect(items.first().locator('.suggest__brand')).toContainText('сум');
	await page.keyboard.press('ArrowDown');
	await expect(items.first()).toHaveClass(/is-active/);
	await expect(page.locator('#q')).toHaveAttribute('aria-activedescendant', (await items.first().getAttribute('id'))!);
	await page.keyboard.press('ArrowUp');
	await expect(items.last()).toHaveClass(/is-active/);
	await page.keyboard.press('Escape');
	await expect(page.locator('#suggest')).toBeHidden();
	await expect(page.locator('#q')).toHaveValue('divan');
	await expect(page.locator('#q')).toBeFocused();
});

test('enter searches the typed text and reports it', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	const report = page.waitForRequest((r) => r.url().endsWith('/api/analytics/search') && r.method() === 'POST');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/ru\/search\?q=divan$/);
	const request = await report;
	const body = request.postDataJSON();
	expect(body.query).toBe('divan');
	expect(body.lang).toBe('ru');
	expect(body.results).toBeGreaterThan(0);
	expect((await request.response())!.status()).toBe(200);
	await expect(page.locator('#q')).toHaveValue('divan');
	await expect(page.locator('#q-top')).toHaveValue('divan');
});

test('search works when analytics is down', async ({ page }) => {
	await page.route('**/api/analytics/search', (route) => route.abort());
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('Enter');
	await expect(page.locator('#results-grid .card').first()).toBeVisible();
	expect(errors).toEqual([]);
});

test('nothing found: says so and offers popular products', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'zzzqqq');
	await expect(page.locator('#suggest .suggest__empty')).toContainText('zzzqqq');
	await expect(page.locator('#suggest .suggest__item')).toHaveCount(4);
});

test('choosing a suggestion searches its title until product pages exist', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/ru\/search\?q=/);
	await expect(page.locator('#results-grid .card').first()).toBeVisible();
});

test('enter during IME composition does not pick a suggestion', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('ArrowDown');
	await page.locator('#q').dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true });
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#suggest')).toBeVisible();
});

test('tab away closes suggestions', async ({ page }) => {
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await expect(page.locator('#suggest')).toBeVisible();
	await page.locator('#categories a.pill').first().focus();
	await expect(page.locator('#suggest')).toBeHidden();
});

test('recent searches are kept only with consent and shown as text', async ({ browser }) => {
	const accept = await browser.newContext();
	await accept.addInitScript(() => localStorage.setItem('arzonol:cookies', '"accept"'));
	let page = await accept.newPage();
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/search/);
	expect(await page.evaluate(() => localStorage.getItem('arzonol:recent-searches'))).toBe('["divan"]');
	await page.click('#search-clear');
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#q')).toBeFocused();
	await expect(page.locator('#suggest .suggest__chip')).toHaveText(['divan']);
	await accept.close();

	const reject = await browser.newContext();
	await reject.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	page = await reject.newPage();
	await page.goto('/ru');
	await page.fill('#q', 'divan');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/search/);
	expect(await page.evaluate(() => localStorage.getItem('arzonol:recent-searches'))).toBeNull();
	await reject.close();

	const hostile = await browser.newContext();
	await hostile.addInitScript(() => {
		localStorage.setItem('arzonol:cookies', '"accept"');
		localStorage.setItem('arzonol:recent-searches', '["<img src=x onerror=alert(1)>", 7]');
	});
	page = await hostile.newPage();
	let alerted = false;
	page.on('dialog', (d) => { alerted = true; void d.dismiss(); });
	await page.goto('/ru');
	await page.focus('#q');
	await expect(page.locator('#suggest .suggest__chip')).toHaveText(['<img src=x onerror=alert(1)>']);
	await expect(page.locator('#suggest img[src="x"]')).toHaveCount(0);
	expect(alerted).toBe(false);
	await hostile.close();
});

test('slash focuses the search unless the person is typing', async ({ page }) => {
	await page.goto('/ru');
	await page.locator('body').press('/');
	await expect(page.locator('#q')).toBeFocused();
	await expect(page.locator('#q')).toHaveValue('');
	await page.keyboard.type('a/b');
	await expect(page.locator('#q')).toHaveValue('a/b');
});

test('header search appears when the hero search scrolls away', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/ru');
	await expect(page.locator('#topnav-search')).not.toHaveClass(/is-visible/);
	await page.evaluate(() => scrollTo(0, 2000));
	await expect(page.locator('#topnav-search')).toHaveClass(/is-visible/);
	await expect(page.locator('#topnav')).toHaveClass(/has-search-visible/);
	await page.locator('body').press('/');
	await expect(page.locator('#q-top')).toBeFocused();
});

test('placeholder is shortened when it does not fit', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/uz');
	await expect(page.locator('#q')).toHaveAttribute('placeholder', 'Tovar yoki brend');
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/uz');
	await expect(page.locator('#q')).toHaveAttribute('placeholder', 'Bugun qanday tovar yoki brend qidiryapsiz?');
});
```

Перед запуском сверить со словарём значение `search.placeholderShort` для узбекского и поправить ожидание в последнем тесте, если оно другое.

- [ ] **Step 3:** `npm --prefix web run test:unit; npm --prefix web run test:e2e` → FAIL: модуля нет; `#q` нет на странице.
- [ ] **Step 4: Реализовать.**
- [ ] **Step 5:** все проверки → 48 тестов Vitest, 67 сквозных.
- [ ] **Step 6: Commit** — `git commit -m "Add the search box with suggestions and keyboard support"`.

---

### Task 9: Окно «Каталог»

**Files:**
- Create: `web/src/lib/overlay.svelte.ts`, `web/src/lib/components/CatalogModal.svelte`, `web/tests/catalog-modal.spec.ts`
- Modify: `web/src/lib/components/Rail.svelte`, `web/src/routes/[lang=lang]/+layout.svelte`

**Interfaces:**
- Consumes: `useCatalog()`, `useI18n()`.
- Produces — общая механика окон для этапов 2–4, перенос из `app.js`, строки 1144–1262 (`focusablesIn`, `restoreFocus`, `trapFocus`, `revealOverlay`, `exitDuration`, `dismissOverlay`, `openDialog`, `closeDialog`):

```ts
// #lib/overlay.svelte.ts
export interface Overlay {
	readonly open: boolean;           // окно в разметке не скрыто (включая время ухода)
	show(trigger?: HTMLElement | null): void;
	hide(): void;
	attach(node: HTMLElement): void;  // привязка к элементу .overlay
}
export function createOverlay(options?: { lockScroll?: boolean }): Overlay;
```

- Поведение, которое должно сохраниться: атрибут `hidden` снимается до добавления класса `is-open` (иначе нет перехода появления); уход — снятие `is-open`, `data-closing="true"`, `hidden` после самого долгого перехода из CSS плюс 20 мс; пока окно открыто, у `.shell` и `.topnav` стоит `inert`; Tab ходит по кругу внутри окна; открытие мышью или касанием ставит фокус на само окно, с клавиатуры — на первый элемент; после закрытия фокус возвращается на элемент, открывший окно; при `lockScroll` у `body` класс `no-scroll`.
- `CatalogModal.svelte`: разметка `frontend/index.html`, строки 1027–1045, и `renderCatalogDrawer` (`app.js`, строки 483–499); пункты — ссылки `a.catalog-drawer__item` на `/{lang}/category/{id}` с числом товаров. Закрывается крестиком, клавишей Esc, нажатием на фон и выбором пункта. Открывается кнопкой `[data-open-catalog]` нижней панели.

- [ ] **Step 1: Падающие сквозные тесты** `catalog-modal.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });
test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	await page.goto('/ru');
});

test('opens from the bottom bar, traps focus, closes on Escape and gives focus back', async ({ page }) => {
	const modal = page.locator('#catalog-modal');
	await expect(modal).toBeHidden();
	await page.locator('#rail [data-open-catalog]').focus();
	await page.keyboard.press('Enter');
	await expect(modal).toBeVisible();
	await expect(modal).toHaveClass(/is-open/);
	await expect(modal).toHaveAttribute('aria-modal', 'true');
	await expect(page.locator('.shell')).toHaveAttribute('inert', '');
	await expect(page.locator('#topnav')).toHaveAttribute('inert', '');
	await expect(page.locator('body')).toHaveClass(/no-scroll/);
	await expect(modal.locator('.catalog-drawer__item')).toHaveCount(3);
	await expect(modal.locator('.catalog-drawer__item').first()).toContainText('Мебель');
	for (let i = 0; i < 8; i++) {
		await page.keyboard.press('Tab');
		expect(await page.evaluate(() => document.querySelector('#catalog-modal')!.contains(document.activeElement))).toBe(true);
	}
	await page.keyboard.press('Escape');
	await expect(modal).toBeHidden();
	await expect(page.locator('.shell')).not.toHaveAttribute('inert', '');
	await expect(page.locator('body')).not.toHaveClass(/no-scroll/);
	await expect(page.locator('#rail [data-open-catalog]')).toBeFocused();
});

test('choosing a category navigates and closes', async ({ page }) => {
	await page.click('#rail [data-open-catalog]');
	await page.click('#catalog-modal .catalog-drawer__item[data-cat="texnika"]');
	await expect(page).toHaveURL(/\/ru\/category\/texnika$/);
	await expect(page.locator('#catalog-modal')).toBeHidden();
	await expect(page.locator('.shell')).not.toHaveAttribute('inert', '');
	await expect(page.locator('#results-title')).toHaveText('Техника');
});

test('closes by the cross and by the backdrop; can be reopened right away', async ({ page }) => {
	const modal = page.locator('#catalog-modal');
	await page.click('#rail [data-open-catalog]');
	await page.click('[data-close-catalog]');
	await expect(modal).toBeHidden();
	await page.click('#rail [data-open-catalog]');
	await expect(modal).toHaveClass(/is-open/);
	await modal.click({ position: { x: 5, y: 5 } });
	await expect(modal).toBeHidden();
	await page.click('#rail [data-open-catalog]');
	await page.keyboard.press('Escape');
	await page.click('#rail [data-open-catalog]'); // повторное открытие во время ухода
	await expect(modal).toHaveClass(/is-open/);
	await expect(modal).toBeVisible();
});
```

Перед реализацией проверить в старой витрине на ширине 375, что нажатие в точке (5, 5) окна попадает на фон, а не на панель; иначе выбрать точку на фоне.

- [ ] **Step 2:** `npm --prefix web run test:e2e` → FAIL: нет `#catalog-modal`.
- [ ] **Step 3: Реализовать.**
- [ ] **Step 4:** все проверки → 48 тестов Vitest, 70 сквозных.
- [ ] **Step 5: Commit** — `git commit -m "Add the catalogue window with shared overlay mechanics"`.

---

### Task 10: Заголовки страниц и индексация

**Files:**
- Create: `web/src/lib/seo.ts`, `web/src/lib/seo.test.ts`, `web/src/lib/components/Seo.svelte`, `web/src/routes/robots.txt/+server.ts`, `web/src/routes/sitemap.xml/+server.ts`, `web/tests/seo.spec.ts`
- Modify: `web/src/env.ts`, `web/src/routes/[lang=lang]/+layout.server.ts` (в данные добавляется `indexable: boolean`), три страницы; удалить `web/static/robots.txt`; `README.md` (строка о `ALLOW_INDEXING`)

**Interfaces:**
- Consumes: `getCatalogRefs()`, `swapLang`, `LANGS`.
- Produces:

```ts
// src/env.ts: закрытая переменная ALLOW_INDEXING — true только при значении '1'; по умолчанию false
// #lib/seo.ts
export function indexingAllowed(allowed: boolean, demo: boolean): boolean; // allowed && !demo
export function alternates(origin: string, url: { pathname: string; search: string; hash: string }): { hreflang: string; href: string }[]; // ru, uz, en, x-default → ru
export function robotsTxt(indexable: boolean, origin: string): string;
export function sitemapXml(origin: string, categoryIds: string[]): string;
```

- `Seo.svelte`: свойства `title: string`, `description?: string`, `noindex?: boolean`. Выводит в `<head>`: `<title>`, описание, `<meta name="robots" content="noindex, nofollow">` — если индексация выключена или `noindex`; на индексируемых по смыслу страницах (главная, категория) — канонический адрес (`origin` + путь без параметров) и ссылки `hreflang`, даже пока индексация выключена.
- Заголовки: главная — `meta.home.title` и `meta.home.description`; категория — `meta.category.*` с названием категории; поиск — `meta.search.title` с запросом, всегда `noindex`, без канонического адреса.
- `robots.txt`: индексация выключена → `User-agent: *` и `Disallow: /`; включена → `Allow: /`, `Disallow: /*/search`, строка `Sitemap: {origin}/sitemap.xml`. Ответ — `text/plain`, `cache-control: max-age=300`.
- `sitemap.xml`: выключена → 404; включена → главная и категории на трёх языках (решение 7).
- Включённую индексацию сквозные тесты не проверяют: стенд работает с демо-каталогом. Её закрепляют тесты логики.

- [ ] **Step 1: Падающие тесты логики** `seo.test.ts`:

```ts
import { expect, test } from 'vitest';
import { alternates, indexingAllowed, robotsTxt, sitemapXml } from './seo.ts';

test('indexing needs both the setting and a real catalogue', () => {
	expect(indexingAllowed(true, false)).toBe(true);
	expect(indexingAllowed(true, true)).toBe(false);
	expect(indexingAllowed(false, false)).toBe(false);
	expect(indexingAllowed(false, true)).toBe(false);
});

test('alternates cover three languages and a default, without query or hash', () => {
	expect(alternates('https://arzonol.uz', { pathname: '/uz/category/mebel', search: '?x=1', hash: '#a' })).toEqual([
		{ hreflang: 'ru', href: 'https://arzonol.uz/ru/category/mebel' },
		{ hreflang: 'uz', href: 'https://arzonol.uz/uz/category/mebel' },
		{ hreflang: 'en', href: 'https://arzonol.uz/en/category/mebel' },
		{ hreflang: 'x-default', href: 'https://arzonol.uz/ru/category/mebel' }
	]);
});

test('robots.txt', () => {
	expect(robotsTxt(false, 'https://arzonol.uz')).toBe('User-agent: *\nDisallow: /\n');
	const open = robotsTxt(true, 'https://arzonol.uz');
	expect(open).toContain('Allow: /\n');
	expect(open).toContain('Disallow: /*/search\n');
	expect(open).toContain('Sitemap: https://arzonol.uz/sitemap.xml\n');
});

test('sitemap lists home and categories in three languages and escapes ids', () => {
	const xml = sitemapXml('https://arzonol.uz', ['mebel', 'a&b']);
	expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
	expect(xml.match(/<url>/g)).toHaveLength(9);
	expect(xml).toContain('<loc>https://arzonol.uz/uz/category/mebel</loc>');
	expect(xml).toContain('a&amp;b');
	expect(xml).not.toContain('a&b<');
});
```

- [ ] **Step 2: Падающие сквозные тесты** `seo.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('home: title, description, canonical, alternates; closed to search engines while demo', async ({ page }) => {
	await page.goto('/uz');
	await expect(page).toHaveTitle('ArzonOL — O‘zbekistonda mebel, texnika va qurilish materiallari narxlari agregatori');
	await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /marketpleys/);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:4173/uz');
	expect(await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) => els.map((el) => `${el.getAttribute('hreflang')} ${el.getAttribute('href')}`)))
		.toEqual(['ru http://localhost:4173/ru', 'uz http://localhost:4173/uz', 'en http://localhost:4173/en', 'x-default http://localhost:4173/ru']);
});

test('titles are in the server html and follow navigation', async ({ page, request }) => {
	expect(await (await request.get('/ru/category/mebel')).text()).toContain('<title>Мебель — цены в Узбекистане | ArzonOL</title>');
	await page.goto('/ru');
	await expect(page).toHaveTitle('ArzonOL — агрегатор цен на мебель, технику и стройматериалы в Узбекистане');
	await page.locator('#cats-grid a.cat[data-cat="mebel"]').click();
	await expect(page).toHaveTitle('Мебель — цены в Узбекистане | ArzonOL');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'http://localhost:4173/ru/category/mebel');
});

test('search pages are never indexed and have no canonical', async ({ page }) => {
	await page.goto('/en/search?q=sofa');
	await expect(page).toHaveTitle('Search: sofa | ArzonOL');
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
	await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
	await page.goto('/ru/search?q=' + encodeURIComponent('</title><script>alert(1)</script>'));
	await expect(page).toHaveTitle('Поиск: </title><script>alert(1)</script> | ArzonOL');
});

test('robots.txt forbids crawling and there is no sitemap while demo', async ({ request }) => {
	const robots = await request.get('/robots.txt');
	expect(robots.status()).toBe(200);
	expect(robots.headers()['content-type']).toContain('text/plain');
	expect(robots.headers()['x-content-type-options']).toBe('nosniff');
	expect(await robots.text()).toBe('User-agent: *\nDisallow: /\n');
	expect((await request.get('/sitemap.xml')).status()).toBe(404);
});
```

- [ ] **Step 3:** `npm --prefix web run test:unit; npm --prefix web run test:e2e` → FAIL: модуля нет; заголовок страницы — `ArzonOL`.
- [ ] **Step 4: Реализовать.** Сервер с выключенным API (`tests/api-down.spec.ts`, порт 4174) ждёт готовности по адресу `/robots.txt`; после удаления статического файла этот адрес отвечает 503 — заменить в `playwright.config.ts` на `/theme-init.js`.
- [ ] **Step 5:** все проверки → 52 теста Vitest, 74 сквозных.
- [ ] **Step 6: Commit** — `git commit -m "Add page titles, canonical links and the indexing switch"`.

---

### Task 11: Сверка со старой витриной, утечка цен, документация

**Files:**
- Create: `web/tests/catalogue-parity.spec.ts`, `web/tests/price-leak.spec.ts`
- Modify: `README.md`, `docs/superpowers/specs/2026-12-12-sveltekit-migration-design.md` (отметка в строке этапа 1)

**Interfaces:**
- Consumes: стенд этапа 0 — старая витрина на `http://127.0.0.1:8100/`, новая на `http://localhost:4173`.
- Старая витрина у гостя всегда сортирует по рейтингу (`app.js`, строка 3659). Чтобы порядок карточек совпал, новой перед загрузкой ставится `arzonol:sort` = `"ratingDesc"`.

- [ ] **Step 1: Сквозной тест утечки цен** `price-leak.spec.ts`. Учётная запись создаётся в тестовой базе стенда.

```ts
import { expect, test } from '@playwright/test';

const API = 'http://127.0.0.1:8100';
type P = { id: string; minPrice: number | null; offers: { price: number }[] };

test('guest pages carry the lowest price and no other price of any product', async ({ playwright, request }) => {
	const member = await playwright.request.newContext({ baseURL: API });
	const signup = await member.post('/api/auth/register', {
		headers: { origin: API },
		data: { email: `leak-${Date.now()}@example.com`, password: 'TestPassword123', name: 'Leak test' }
	});
	expect(signup.status()).toBe(200);
	const products: P[] = (await (await member.get('/api/products')).json()).products;
	expect(products.some((p) => p.offers.length > 1)).toBe(true);

	const open = new Set(products.map((p) => p.minPrice).filter((v): v is number => v !== null));
	const closed = [...new Set(products.flatMap((p) => p.offers.map((o) => o.price)))].filter((price) => !open.has(price));
	expect(closed.length).toBeGreaterThan(20);

	for (const path of ['/ru', '/uz', '/en', '/ru/category/mebel', '/ru/category/texnika', '/ru/category/qurilish', '/ru/search?q=divan']) {
		const html = (await (await request.get(path)).text()).replace(/[\s  ]/g, '');
		for (const price of closed) expect(html.includes(String(price)), `${path}: ${price}`).toBe(false);
		for (const p of products.filter((p) => p.minPrice !== null).slice(0, 5)) expect(html.includes(String(p.minPrice)) || !html.includes(`data-id="${p.id}"`), `${path}: ${p.id}`).toBe(true);
	}
	await member.dispose();
});
```

Число, совпавшее с закрытой ценой случайно (например, внутри адреса картинки), — повод разобраться, а не ослаблять тест: ограничить проверку числами длиной от 5 знаков и убедиться, что совпадение не цена.

- [ ] **Step 2: Сквозной тест сверки** `catalogue-parity.spec.ts`. Сравнивается состав и порядок товаров и вид всего, кроме ценника (он у гостя изменён намеренно).

```ts
import { expect, test, type Page } from '@playwright/test';

const OLD = 'http://127.0.0.1:8100/';
const STYLE = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border-radius',
	'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'text-decoration-line'];
// Без ценника (.tag): у гостя он другой по замыслу. Высоту карточки он меняет, поэтому у карточки сверяем только ширину
const SAME_BOX = ['h1.wordmark', '.hero__tagline', '#search-form', '#categories .pill >> nth=0', '#controls-bar', '#sort-select', '#filter-stock',
	'[data-platform-filter] >> nth=0', '.card >> nth=0 >> .card__media', '.card >> nth=0 >> .card__brand', '.card >> nth=0 >> .card__title', '.card >> nth=0 >> .fav'];
const SAME_STYLE = ['.section__title >> nth=0', '.section__count >> nth=0', '.cat >> nth=0', '.cat__name >> nth=0', '.brand-chip >> nth=0', '.partners__title'];

async function look(page: Page, selector: string, box: boolean) {
	const el = page.locator(selector);
	if (!(await el.isVisible())) return 'hidden';
	const rect = (await el.boundingBox())!;
	const style = await el.evaluate((node, props) => props.map((p) => getComputedStyle(node).getPropertyValue(p)), STYLE);
	return { size: box ? [Math.round(rect.width), Math.round(rect.height)] : null, style };
}
const cardIds = (page: Page, scope: string) =>
	page.locator(`${scope} .card`).evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));

for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375, 1280])
		test(`catalogue matches the old storefront: ${lang} ${width}`, async ({ browser }) => {
			const context = await browser.newContext({ viewport: { width, height: 900 } });
			await context.addInitScript((l) => {
				localStorage.setItem('arzonol:lang', l);
				localStorage.setItem('arzonol:cookies', '"reject"');
				localStorage.setItem('arzonol:sort', '"ratingDesc"');
			}, lang);
			const oldPage = await context.newPage();
			await oldPage.goto(OLD);
			await oldPage.waitForSelector('#sections .card');
			const newPage = await context.newPage();
			await newPage.goto(`/${lang}`);
			await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
			for (const p of [oldPage, newPage]) await p.evaluate(() => document.fonts.ready);

			// главная: те же товары в том же порядке в каждой ленте
			for (let i = 0; i < 4; i++)
				expect(await cardIds(newPage, `#sections > .section >> nth=${i}`), `лента ${i}`).toEqual(await cardIds(oldPage, `#sections > .section >> nth=${i}`));
			for (const selector of [...SAME_BOX, ...SAME_STYLE]) {
				const fresh = await look(newPage, selector, SAME_BOX.includes(selector));
				expect(fresh, selector).toEqual(await look(oldPage, selector, SAME_BOX.includes(selector)));
				expect(fresh, selector).not.toBe('hidden');
			}

			// категория
			await oldPage.locator('#cats-grid [data-cat="mebel"]').click();
			await newPage.goto(`/${lang}/category/mebel`);
			await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
			expect(await cardIds(newPage, '#results-grid')).toEqual(await cardIds(oldPage, '#results-grid'));
			expect(await newPage.locator('#results-title').textContent()).toBe(await oldPage.locator('#results-title').textContent());
			expect(await newPage.locator('#results-count').textContent()).toBe(await oldPage.locator('#results-count').textContent());
			for (const selector of ['#results-title', '#results-count', '#results .section__reset'])
				expect(await look(newPage, selector, false), selector).toEqual(await look(oldPage, selector, false));

			// поиск: старая витрина ищет внутри выбранной категории, поэтому сначала возвращаемся на главную
			await oldPage.locator('#results [data-reset]').click();
			for (const q of ['divan', 'самсунг', 'artel muzlatkich', '🔥']) {
				await oldPage.fill('#q', q);
				await oldPage.press('#q', 'Enter');
				await newPage.goto(`/${lang}/search?q=${encodeURIComponent(q)}`);
				await expect(newPage.locator('#sort-select')).toHaveValue('ratingDesc');
				expect(await cardIds(newPage, '#results-grid'), q).toEqual(await cardIds(oldPage, '#results-grid'));
				expect(await newPage.locator('#results-count').textContent(), q).toBe(await oldPage.locator('#results-count').textContent());
			}
			await context.close();
		});
```

Если старая витрина сортирует найденное иначе, чем ожидает тест (в `applyView` поиск фильтрует и затем сортирует по выбранной сортировке, без оценки совпадения), — источником истины остаётся старая витрина: страница поиска новой должна давать тот же порядок.

- [ ] **Step 3:** `npm --prefix web run test:e2e -- catalogue-parity price-leak` → PASS, 7 тестов. Каждое расхождение — ошибка разметки или поведения новой витрины; общие файлы стилей не менять.
- [ ] **Step 4: Проверить запреты.**

Run: `grep -rn "{@html" web/src; grep -rnE '\$lib|\$app/stores|\$env/' web/src; git diff --stat sveltekit-stage-0 -- frontend backend`
Expected: ничего не выводится.

- [ ] **Step 5: Посмотреть глазами и снять для владельца.** Главная, категория и поиск рядом со старой витриной на ширине 320, 375, 820 и 1280, в светлой и тёмной теме, на трёх языках. Снимки карточки гостя (решение 1) — в отчёт по этапу: это первое видимое изменение, владелец должен его увидеть.
- [ ] **Step 6: Документация.** В `README.md`, раздел «Новая витрина (SvelteKit)»: что уже работает (главная, категории, поиск), переменная `ALLOW_INDEXING=1` и условие включения индексации. В проекте переезда, в строке этапа 1, дописать «— сделано» с датой и веткой.
- [ ] **Step 7: Полный прогон.** `npm test && npm --prefix web run check && npm run test:e2e` → 21 тест Python, 9 Node, 52 Vitest, 81 сквозной.
- [ ] **Step 8: Commit** — `git commit -m "Verify catalogue parity and that guest pages leak no prices"`.

---

## Готовность этапа

- `/{lang}`, `/{lang}/category/{id}` и `/{lang}/search?q=…` приходят с сервера с товарами и ценой «от»; состав и порядок товаров совпадают со старой витриной при той же сортировке.
- Ни одна гостевая страница не содержит цен, кроме самой низкой.
- Сортировка, фильтры, подсказки поиска и окно «Каталог» работают как в старой витрине, с учётом решений 1–8.
- Индексация выключена; включается настройкой `ALLOW_INDEXING=1` вместе с `ARZONOL_DEMO=0`.
- Ветка `sveltekit-stage-1` не слита и не отправлена.
