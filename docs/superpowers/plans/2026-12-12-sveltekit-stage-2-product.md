# Переезд на SvelteKit, этап 2 «Товар» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Товар открывается окном (шторкой на телефоне) из списка и отдельной страницей `/{lang}/product/{slug}-{id}` по прямому адресу; гость видит самую низкую цену и закрытые строки магазинов; старые ссылки `/?product=<id>` ведут на страницу товара.

**Architecture:** Содержимое товара — один компонент `ProductView`, который рисуется и в окне `#overlay`, и на странице. Окно открывается поверхностной навигацией SvelteKit 3 (`goto(url, { shallow: true, state })`): адрес меняется на адрес товара, «Назад» закрывает окно, обновление страницы приводит на отдельную страницу. Данные товара берутся из гостевого каталога, который макет `[lang=lang]` уже загружает; отдельного запроса к API нет.

**Tech Stack:** SvelteKit 3.5, Svelte 5 (руны), TypeScript 6, Vitest, Playwright. FastAPI не меняется.

**Spec:** `docs/superpowers/specs/2026-12-12-sveltekit-migration-design.md` — строка «2. Товар» раздела 7; разделы 6.2, 6.3, 6.5, 6.7, 6.8, 6.9, 8. Список задач и правила — `docs/superpowers/plans/2026-12-12-sveltekit-remaining-work.md`, разделы 3 и 5.

## Global Constraints

- Ветка `sveltekit-stage-2` от `sveltekit-stage-1`. В `main` не пушить, автослияние не включать.
- В силе все правила раздела 3 документа оставшейся работы: SvelteKit 3 (не 2), `frontend/` и `backend/` не изменяются, общие стили не копируются и не правятся, новые правила — только в `web/src/app.css`, импорты `#lib/...` с расширением файла, модули `*.svelte.ts` ничего не читают из `window`/`localStorage` при импорте.
- Гостю из цен показывается только `minPrice`. Ни разметка страницы товара, ни вложенные данные не содержат других цен; порядок значков магазинов — как пришёл из API.
- Сервер SvelteKit → FastAPI: только GET, без cookie. Запросы на запись (аналитика) — из браузера в `/api/...`.
- Данные вставляются только как текст. Единственное исключение этапа — блок разметки для поисковиков (задача 8): JSON собирается функцией `jsonLdScript`, которая экранирует `<`, `>`, `&`, U+2028, U+2029, и покрыт тестом с `</script>` в названии.
- Сгенерированные `web/src/lib/i18n/{ru,uz,en}.ts` не правятся; новые ключи — в `i18n/extra/{ru,uz,en}.ts` сразу на трёх языках.
- Окно товара — на `createOverlay` из `web/src/lib/overlay.svelte.ts`. Жест шторки — перенос `initSheetDrag` как есть, без библиотек.
- Поверхностная навигация — `goto(href, { shallow: true, state: { product: id } })` из `$app/navigation`; `pushState`/`replaceState` в версии 3 устарели. `persistState` не включать: после обновления страницы должна открываться отдельная страница.
- После каждой задачи проходят `npm test`, `npm --prefix web run check`, `npm run test:e2e` (из корня репозитория).

## Решения, принятые в плане

Проект оставил их исполнителю. Владелец видит их в отчёте по этапу.

1. **Правило адреса.** `{slug}` — название на языке страницы: строчные, кириллица → латиница по таблице поиска (`CYR_TO_LAT`), диакритика снимается, всё кроме `a–z0–9` → `-`, не длиннее 60 знаков (обрезка по последнему `-`). Пустой `{slug}` даёт адрес `/{lang}/product/{id}`. Товар находится по `{id}` на конце: параметр равен `id` или кончается на `-{id}`.
2. **Карточка — ссылка.** `button.card__open` становится `a.card__open` с адресом товара: поисковик видит ссылки на товары, средняя кнопка мыши и Ctrl+клик открывают страницу в новой вкладке, без скриптов ссылка ведёт на страницу. Обычный клик открывает окно. Вид не меняется — сверяет тест задачи 9. «Созвездие» и подсказки поиска остаются кнопками, как в старой витрине.
3. **Окно товара на странице товара не открывается.** На отдельной странице нет списка, из которого его открывать.
4. **Заголовок товара.** В окне — `h2` (как в старой витрине), на странице — `h1`.
5. **Отдельная страница** — та же разметка `.sheet` в колонке по центру, без крестика, грэббера и затемнения; над ней — ссылка в категорию товара. Кнопки «сравнить», «уведомить», «отслеживать» на этапе 2 есть, но ничего не делают (этап 3). Блок AI на этапе 2 не рисуется (этап 4).
6. **Цена в окне гостя** — `formatPriceFrom(minPrice)`, без класса `is-hidden-price`; нет в наличии — «Нет в наличии».
7. **Неизвестный товар в `/?product=`** — перенаправление на главную языка с остальными параметрами. Если API недоступен — тоже на главную (там будет страница 503).
8. **`title` страницы товара без цены:** «{name} — цены в Узбекистане | ArzonOL». Цена «от» есть в описании, если товар в наличии.

## Review Focus

1. **Странный адрес товара:** `/ru/product/` с пустым параметром, `/ru/product/-f01`, `/ru/product/f01-f01`, `/ru/product/FOO-F01`, `%00`, 500 знаков — 404 или перенаправление на правильный адрес, не 500 и не петля перенаправлений. → Задачи 1 и 4.
2. **История браузера:** открыть окно → «Назад» → «Вперёд» → окно снова открыто; открыть окно, закрыть крестиком → «Назад» уходит со страницы списка, а не открывает окно повторно; обновить страницу с открытым окном → отдельная страница. → Задача 5.
3. **Битые и странные картинки:** `image` не грузится, `thumbs` пустой, миниатюра совпадает с главной — заглушка, без надписи `alt` поверх; галерея не ломается. → Задача 3.
4. **Аналитика недоступна или медленная:** окно и страница открываются, ошибок в консоли страницы нет. → Задача 5.
5. **Жест шторки:** касание без сдвига, бросок вверх, второй палец, отпускание после остановки, «уменьшить движение» — шторка не застревает со своим `transform`. → Задача 6.

---

## Перед началом

- [ ] Ветка уже создана: `git branch --show-current` → `sveltekit-stage-2`. Закоммитить этот план: `git add docs/superpowers/plans/2026-12-12-sveltekit-stage-2-product.md && git commit -m "Add stage 2 plan"`.
- [ ] Исходное состояние зелёное: `npm test && npm --prefix web run check && npm run test:e2e` → 21 Python, 9 Node, 53 Vitest, 82 сквозных.

## Файлы этапа

| Файл | Ответственность |
|---|---|
| `web/src/lib/catalog/address.ts` | адрес товара: построение и разбор |
| `web/src/lib/catalog/product.ts` | данные блоков товара: строки предложений, цена, рейтинг |
| `web/src/lib/photo.ts` | заглушка битого фото, подгонка неквадратного фото |
| `web/src/lib/sheet-drag.ts` | жест шторки (действие Svelte) и его чистые расчёты |
| `web/src/lib/analytics.ts` | отправка просмотра товара |
| `web/src/lib/state/product.svelte.ts` | открытие и закрытие окна товара через историю |
| `web/src/lib/components/Gallery.svelte`, `ProductView.svelte`, `ProductSheet.svelte` | галерея, содержимое товара, окно |
| `web/src/routes/[lang=lang]/product/[ref]/` | отдельная страница |
| `web/src/routes/+server.ts` | корневое перенаправление и старые ссылки |
| `web/src/lib/seo.ts`, `components/Seo.svelte`, `routes/sitemap.xml/+server.ts` | разметка товара и карта сайта |
| `web/tests/product*.spec.ts` | сквозные тесты |

---

### Task 1: Адрес товара

**Files:**
- Create: `web/src/lib/catalog/address.ts`, `web/src/lib/catalog/address.test.ts`
- Modify: `web/src/lib/catalog/search.ts` (экспортировать `CYR_TO_LAT`)

**Interfaces:**
- Consumes: `CYR_TO_LAT: Record<string, string>` из `search.ts`; `Product`, `Lang`.
- Produces:
  - `productSlug(title: string): string`
  - `productRef(product: Pick<Product, 'id' | 'title'>, lang: Lang): string` — `{slug}-{id}` или `{id}`
  - `productPath(product: Pick<Product, 'id' | 'title'>, lang: Lang): string` — `/{lang}/product/{ref}`
  - `findByRef(ref: string, products: Product[]): Product | undefined`

- [ ] **Step 1: Write the failing tests** in `address.test.ts`:

```ts
test('slug is the title in latin letters', () => {
	expect(productSlug('Burchak divan «Milan»')).toBe('burchak-divan-milan');
	expect(productSlug('Угловой диван «Милан»')).toBe('uglovoy-divan-milan');
	expect(productSlug('Corner Sofa "Milan"')).toBe('corner-sofa-milan');
	expect(productSlug('Ўзбек қўғирчоқ')).toBe('ozbek-qogirchoq');
	expect(productSlug('Café Crème 2.0')).toBe('cafe-creme-2-0');
});
test('strange titles', () => {
	expect(productSlug('')).toBe('');
	expect(productSlug('«»!!! — ***')).toBe('');
	expect(productSlug('🛋️')).toBe('');
	const long = productSlug('очень '.repeat(40));
	expect(long.length).toBeLessThanOrEqual(60);
	expect(long).not.toMatch(/^-|-$/);
	expect(productSlug('a'.repeat(100))).toBe('a'.repeat(60)); // нет «-» — режем по длине
});
test('path and ref', () => {
	const p = { id: 'f01', title: { ru: 'Угловой диван «Милан»', uz: 'Burchak divan «Milan»', en: 'Corner Sofa "Milan"' } };
	expect(productPath(p, 'uz')).toBe('/uz/product/burchak-divan-milan-f01');
	expect(productPath({ ...p, title: { ru: '!!!', uz: '!!!', en: '!!!' } }, 'ru')).toBe('/ru/product/f01');
});
test('product is found only by the id at the end', () => {
	const products = [{ id: 'f01' }, { id: 't01' }, { id: 'a-1' }] as Product[];
	expect(findByRef('burchak-divan-milan-f01', products)?.id).toBe('f01');
	expect(findByRef('f01', products)?.id).toBe('f01');
	expect(findByRef('anything-t01', products)?.id).toBe('t01');
	expect(findByRef('x-a-1', products)?.id).toBe('a-1');
	expect(findByRef('f011', products)).toBeUndefined();
	expect(findByRef('', products)).toBeUndefined();
	expect(findByRef('FOO-F01', products)).toBeUndefined();
});
```

- [ ] **Step 2:** `npm --prefix web run test:unit -- address` → FAIL (модуля нет).
- [ ] **Step 3: Implement** `address.ts`. Порядок в `productSlug`: `toLowerCase()` → замена по `CYR_TO_LAT` по символам → `normalize('NFKD')` и удаление `\p{M}` → `[^a-z0-9]+` → `-` → обрезка `-` по краям → если длиннее 60, обрезать до 60 и затем до последнего `-` (если он есть) → снова обрезка `-`. `findByRef` выбирает товар с самым длинным `id`, для которого `ref === id || ref.endsWith('-' + id)`.
- [ ] **Step 4:** `npm --prefix web run test:unit` → PASS; `npm --prefix web run check` → 0 ошибок.
- [ ] **Step 5: Commit** — `git commit -m "Build and parse product addresses"`.

---

### Task 2: Блоки товара для гостя и новые тексты

**Files:**
- Create: `web/src/lib/catalog/product.ts`, `web/src/lib/catalog/product.test.ts`
- Modify: `web/src/lib/i18n/extra/{ru,uz,en}.ts`, `web/src/lib/i18n/dictionaries.test.ts`

**Interfaces:**
- Consumes: `lowestPrice`, `offersCount` из `prices.ts`.
- Produces:
  - `type OffersView = { kind: 'empty' } | { kind: 'locked'; count: number }` — этап 3 добавит `{ kind: 'open'; rows: ... }`
  - `offersView(product: Product, unlocked: boolean): OffersView`
  - `galleryImages(product: Pick<Product, 'image' | 'thumbs'>): string[]` — главное фото и миниатюры без повторов и пустых строк
  - Ключи словаря: `gate.allTitle`, `gate.allText`, `meta.product.title`, `meta.product.description`, `meta.product.descriptionNoPrice`.

- [ ] **Step 1: Write the failing tests:**

```ts
test('guest sees a placeholder row per offer, none when there are no offers', () => {
	expect(offersView({ ...base, offersCount: 4, offers: [] }, false)).toEqual({ kind: 'locked', count: 4 });
	expect(offersView({ ...base, offersCount: 0, offers: [] }, false)).toEqual({ kind: 'empty' });
});
test('gallery has no duplicates and no empty sources', () => {
	expect(galleryImages({ image: '/a.jpg', thumbs: ['/a.jpg', '', '/b.jpg', '/b.jpg'] })).toEqual(['/a.jpg', '/b.jpg']);
	expect(galleryImages({ image: '', thumbs: [] })).toEqual(['']); // одна рамка с заглушкой
});
```

В `dictionaries.test.ts` добавить пять ключей в список `extra` и поднять ожидаемое число ключей с 254 до 259.

- [ ] **Step 2:** тесты → FAIL.
- [ ] **Step 3: Implement** `product.ts` и тексты. Тексты (показать владельцу в отчёте):

| Ключ | ru | uz | en |
|---|---|---|---|
| `gate.allTitle` | Все цены по магазинам — после входа | Do‘konlar bo‘yicha barcha narxlar — kirgandan keyin | All store prices after sign-in |
| `gate.allText` | Выше — самая низкая цена. Войдите, чтобы увидеть цены всех восьми маркетплейсов, сроки доставки и следить за снижением. | Yuqorida — eng past narx. Sakkizta marketpleysning barcha narxlarini, yetkazib berish muddatlarini ko‘rish va narx pasayishini kuzatish uchun kiring. | Above is the lowest price. Sign in to see prices from all eight marketplaces, delivery times, and to track price drops. |
| `meta.product.title` | {name} — цены в Узбекистане \| ArzonOL | {name} — O‘zbekistondagi narxlar \| ArzonOL | {name} — prices in Uzbekistan \| ArzonOL |
| `meta.product.description` | {brand} {name}: от {price} в {n} предложениях маркетплейсов Узбекистана. Сравните цены на ArzonOL. | {brand} {name}: O‘zbekiston marketpleyslarida {n} ta taklif, {price} dan. Narxlarni ArzonOL’da solishtiring. | {brand} {name}: from {price} across {n} offers on Uzbek marketplaces. Compare prices on ArzonOL. |
| `meta.product.descriptionNoPrice` | {brand} {name}: сравнение цен маркетплейсов Узбекистана на ArzonOL. | {brand} {name}: O‘zbekiston marketpleyslari narxlarini ArzonOL’da solishtiring. | {brand} {name}: compare Uzbek marketplace prices on ArzonOL. |

- [ ] **Step 4:** `npm --prefix web run test:unit` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Add guest product blocks data and new gate texts"`.

---

### Task 3: Фото — заглушка, подгонка, галерея

**Files:**
- Create: `web/src/lib/photo.ts`, `web/src/lib/components/Gallery.svelte`, `web/tests/photo.spec.ts`
- Modify: `web/src/routes/[lang=lang]/+layout.svelte` (подключить обработчики в `onMount`)

**Interfaces:**
- Produces:
  - `IMG_FALLBACK: string` — та же SVG-заглушка, что в `app.js` (строки 3229–3233), байт в байт
  - `PHOTO_SELECTOR = '.card__media img, .orbit__media img, .orbit--bare img, .sheet__photo > img'`
  - `installPhotoHandlers(root: Document): () => void` — `load` и `error` на фазе перехвата, как в `wireEvents` старой витрины; возвращает функцию снятия
  - `Gallery.svelte`: props `{ images: string[]; alt: string }`; разметка `div.sheet__media > div.sheet__photo > img` и `div.sheet__thumbs[role=group][aria-label=t('sheet.photos')]` с кнопками `button.sheet__thumb[aria-pressed][aria-label=fill('sheet.photo',{n})]`. При смене `images` выбранной становится первая.

- [ ] **Step 1: Write the failing e2e tests** (`photo.spec.ts`):
  - `broken card photo is replaced by the placeholder`: перехватить `**/assets/img/products/**/f01.jpg` → 404; на `/ru` у `.card[data-id=f01] img` атрибут `src` начинается с `data:image/svg+xml`.
  - `letterboxed photo gets the edge fill`: подменить фото `f01` на картинку 200×100 (сгенерировать PNG в тесте); у `img` класс `is-letterboxed`, у родителя непустой `background-image`.
- [ ] **Step 2:** `npm run test:e2e -- photo` → FAIL.
- [ ] **Step 3: Implement** `photo.ts` переносом `edgeFill`, `fitPhoto`, `IMG_FALLBACK` (кеш `edgeFills` — внутри модуля, это кеш браузера, на сервере функции не вызываются); `installPhotoHandlers` вызвать в `onMount` макета `[lang=lang]` и снять при размонтировании. Картинки, загрузившиеся до гидратации, обработать один раз при установке: пройти `root.querySelectorAll(PHOTO_SELECTOR)` с `complete === true` (битые — `naturalWidth === 0` → заглушка). `Gallery.svelte` — по `fillSheet` (строки 1303–1310) и обработчику `data-swap` (3389–3393).
- [ ] **Step 4:** сквозные → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Add photo placeholder, letterbox fill and the gallery"`.

---

### Task 4: Отдельная страница товара

**Files:**
- Create: `web/src/lib/components/ProductView.svelte`, `web/src/routes/[lang=lang]/product/[ref]/+page.ts`, `+page.svelte`, `web/tests/product-page.spec.ts`
- Modify: `web/src/app.css`, `web/tests/price-leak.spec.ts`

**Interfaces:**
- Consumes: `findByRef`, `productRef`, `productPath` (задача 1); `offersView`, `galleryImages`, ключи `gate.allTitle`, `gate.allText`, `meta.product.*` (задача 2); `Gallery` (задача 3); `Seo`.
- Produces:
  - `ProductView.svelte`: props `{ product: Product; heading: 'h1' | 'h2'; onClose?: () => void }`. Рисует содержимое `.sheet` из `frontend/index.html` (строки 604–688) без блока AI: `Gallery`, `#sheet-chart-box` (у гостя `hidden`), `.sheet__body` (бренд, заголовок с `id="sheet-title"`, рейтинг как в `fillSheet`, `.sheet__price-panel`, `.sheet__offers-section` с `.offers-wrap`, строками-заглушками `offer-row--skeleton` по `offersView` и `.offers-gate` с `gate.allTitle`/`gate.allText` и кнопками входа/регистрации без действия, `.sheet__disclaimer`), `.sheet__actions`. Крестик `.sheet__close` и `.sheet__footer` — только при `onClose`.
  - `+page.ts` `load`: из `await parent()` берёт `products`; `findByRef(params.ref, products)` → нет товара: `error(404, 'not-found')`; `params.ref !== productRef(product, lang)` → `redirect(301, productPath(product, lang) + url.search)`; иначе `{ product }`.

- [ ] **Step 1: Write the failing e2e tests** (`product-page.spec.ts`):
  - `direct address renders the product page on the server`: `request.get('/ru/product/uglovoy-divan-milan-f01')` → 200; в HTML есть `<h1`, название `Угловой диван «Милан»`, `src` главного фото, `minPrice` товара в виде `formatPriceFrom` и `rel="canonical"` на тот же адрес.
  - `page shows guest blocks`: в браузере — `.offer-row--skeleton` столько, сколько `offersCount`; `.offers-gate` видим с текстом `gate.allTitle`; `#sheet-chart-box` скрыт; нет `.sheet__close`; ссылка `a[href="/ru/category/mebel"]` над товаром.
  - `wrong slug redirects permanently`: `/uz/product/xxx-f01` и `/uz/product/f01` → 301 на `/uz/product/burchak-divan-milan-f01`; параметры сохраняются (`?a=1`).
  - `unknown product is a 404 in the page language`: `/en/product/nope-zz99`, `/ru/product/`, `/ru/product/-`, `/ru/product/f011` → 404 с текстом `notFound.title` на нужном языке.
  - `thumbnails swap the photo`: клик по второй миниатюре меняет `src` у `.sheet__photo > img`, `aria-pressed` переходит.
  - В `price-leak.spec.ts` добавить в список адресов все 36 страниц товаров на `ru` и по одной на `uz`, `en` (адреса брать из `productPath`, импортируя `#lib/catalog/address.ts` или повторив правило в тесте). Для страницы товара проверять, что его `minPrice` есть, а закрытых цен нет.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: Implement.** Страница — вне группы `(catalog)`: без `Hero` и панели фильтров. Разметка: `<nav class="product-page__crumbs"><a href="/{lang}/category/{cat}">{label}</a></nav>` и `<article class="product-page"><div class="sheet">…</div></article>`. В `app.css` — правила для `.product-page .sheet` (статичный блок: `transform: none; max-height: none; overflow: visible; margin-inline: auto`, ширина как у окна) и отступы крошек. `Seo`: `title = fill('meta.product.title', { name })`, описание — `meta.product.description` при `minPrice !== null`, иначе `descriptionNoPrice`.
- [ ] **Step 4:** все тесты → PASS. Скриншот страницы на 1280 и 375 приложить к отчёту для владельца.
- [ ] **Step 5: Commit** — `git commit -m "Add the product page with guest price and locked offers"`.

---

### Task 5: Окно товара из списка

**Files:**
- Create: `web/src/lib/components/ProductSheet.svelte`, `web/src/lib/state/product.svelte.ts`, `web/src/lib/analytics.ts`, `web/src/lib/analytics.test.ts`, `web/tests/product-sheet.spec.ts`
- Modify: `web/src/lib/overlay.svelte.ts`, `web/src/lib/components/Card.svelte`, `Hero.svelte`, `SearchBox.svelte`, `web/src/routes/[lang=lang]/+layout.svelte`, `web/src/routes/[lang=lang]/product/[ref]/+page.svelte`, `web/src/app.d.ts`, `web/src/app.css`

**Interfaces:**
- Consumes: `ProductView` (задача 4), `productPath` (задача 1), `createOverlay`.
- Produces:
  - `App.PageState { product?: string }` в `app.d.ts`
  - `createOverlay(options: { lockScroll?: boolean; onEscape?: () => void })` — если `onEscape` задан, Esc вызывает его вместо `hide()`
  - `productSheet` в `state/product.svelte.ts`: `open(product: Product, lang: Lang, trigger: HTMLElement | null, byPointer: boolean): void` — `goto(productPath(...), { shallow: true, state: { product: id } })`; `close(): void` — `history.back()`, если `page.state.product` задан; `trigger`/`byPointer` хранятся до показа окна
  - `isPlainClick(e: MouseEvent): boolean` — левая кнопка без Ctrl/Meta/Shift/Alt
  - `sendView(id: string, fetchFn?: typeof fetch): Promise<void>` — `POST /api/analytics/view/{encodeURIComponent(id)}`, `credentials: 'same-origin'`, ошибки проглатываются

- [ ] **Step 1: Write the failing tests.** `analytics.test.ts`: `sendView('a/b')` зовёт `fetch('/api/analytics/view/a%2Fb', { method: 'POST', … })`; отклонённый `fetch` не бросает. `product-sheet.spec.ts`:
  - `card click opens the window and changes the address`: на `/ru` клик по `.card[data-id=f01] .card__open` → `#overlay` с классом `is-open`, URL `/ru/product/uglovoy-divan-milan-f01`, `#sheet-title` — название, фон `.shell` с `inert`.
  - `back closes the window, forward opens it again`: `goBack()` → URL `/ru`, окно скрыто, фокус на той карточке, `body` без `no-scroll`; `goForward()` → окно открыто.
  - `cross, backdrop and Esc close and take the history entry back`: каждый способ → URL `/ru`; затем `goBack()` уходит с `/ru` (на `about:blank` или предыдущую страницу), окно не открывается.
  - `reload with the window open shows the product page`: открыть окно → `page.reload()` → `h1` с названием, `#overlay` нет.
  - `ctrl+click and middle click open a new tab`: `a.card__open` имеет `href` адреса товара (проверить атрибут); обычный клик не меняет документ (`page.on('framenavigated')` не срабатывает для главного фрейма).
  - `constellation and search suggestion open the product`: клик по `.orbit` (не клон) и выбор подсказки поиска (`div` → первый `[data-suggest]`, Enter) → окно с этим товаром.
  - `view is sent to analytics and its failure is harmless`: на открытие окна и на загрузку страницы товара уходит `POST /api/analytics/view/f01`; при `route.abort()` окно открывается, в консоли нет ошибок.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: Implement.**
  - `ProductSheet.svelte` — разметка `#overlay` из `index.html` (602–606, 690–697): `.sheet-backdrop[data-close-sheet]`, `.sheet#sheet`, `.sheet__grabber#sheet-grabber`; внутри — `ProductView heading="h2" onClose={productSheet.close}`. `createOverlay({ lockScroll: true, onEscape: productSheet.close })`. Клик по затемнению или по самому `#overlay` → `close()`.
  - Окно показывается и прячется эффектом от `page.state.product`: есть id и товар в каталоге → `show(trigger, byPointer)`; нет → `hide()`. Данные окна — последний показанный товар, чтобы при уходе окна содержимое не пропадало.
  - `Card.svelte`: `a.card__open[href=productPath]`, `onclick` при `isPlainClick` — `preventDefault()` и `productSheet.open(...)`. В `app.css` — `a.card__open { color: inherit; text-decoration: none; }`, если сверка задачи 9 покажет разницу.
  - `Hero.svelte` (`.orbit`) и `SearchBox.svelte` (`pickProduct`) зовут `productSheet.open`; подсказки перед этим закрываются, как сейчас.
  - `sendView` — при показе окна и в `onMount` страницы товара.
- [ ] **Step 4:** все тесты → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Open products in a window with their own address"`.

---

### Task 6: Смахивание шторки

**Files:**
- Create: `web/src/lib/sheet-drag.ts`, `web/src/lib/sheet-drag.test.ts`
- Modify: `web/src/lib/components/ProductSheet.svelte`, `web/tests/product-sheet.spec.ts`

**Interfaces:**
- Produces:
  - `SHEET_FLICK = 0.4`, `SHEET_CLOSE_SHARE = 0.25`, `DRAWER_SLOPE = 0.72 / 0.32`
  - `rubberband(over: number, size: number, k?: number): number`
  - `shouldClose(a: { open: boolean; released: boolean; velocity: number; offset: number; size: number }): boolean` — `!open || (released && velocity > -0.05 && (velocity > SHEET_FLICK || offset > size * SHEET_CLOSE_SHARE))`
  - `settleMs(a: { close: boolean; offset: number; size: number; velocity: number; exitMs: number; enterMs: number }): number` — как в `release` старой витрины, с пределами 120…`exitMs` и 160…`enterMs`
  - `clearSheetDrag(sheet: HTMLElement, backdrop: HTMLElement): void`
  - действие Svelte `sheetDrag(handle: HTMLElement, opts: { overlay: HTMLElement; sheet: HTMLElement; backdrop: HTMLElement; onClose: () => void })`

- [ ] **Step 1: Write the failing tests.** Unit: `rubberband(0, 500) === 0`, `rubberband(100, 500)` меньше 100 и больше 0, монотонно растёт; `shouldClose` — бросок (`velocity 0.5`, `offset 10`) → true; медленно на 30 % → true; медленно на 10 % → false; обратно вверх (`velocity -0.2`, `offset 200`) → false; `pointercancel` (`released: false`) → false; `open: false` → true. `settleMs` в пределах. E2E на 375×812: открыть окно, `page.mouse` тянет `#sheet-grabber` на 400 px вниз и отпускает → окно закрыто, URL `/ru`; тянет на 40 px медленно (с паузой 150 мс перед отпусканием) → окно открыто, у `#sheet` пустой `style.transform` после `transitionend`; с `reducedMotion: 'reduce'` закрытие тоже работает.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: Implement** переносом `initSheetDrag` и `clearSheetDrag` (`app.js` 1650–1779) построчно; вместо `closeSheet()` — `opts.onClose()`; `REDUCED_MOTION` — `(prefers-reduced-motion: reduce)`; `cssMs` читает `--dur-drawer-exit` и `--dur-drawer`. `clearSheetDrag` вызывается при каждом показе окна. Действие подключается к грэбберу в `ProductSheet.svelte`.
- [ ] **Step 4:** все тесты → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Port the swipe-down gesture of the product sheet"`.

---

### Task 7: Старые ссылки и корневое перенаправление

**Files:**
- Create: `web/src/lib/root.ts`, `web/src/lib/root.test.ts`, `web/tests/old-links.spec.ts`
- Modify: `web/src/routes/+server.ts`

**Interfaces:**
- Consumes: `productPath`, `pickLang`, `getProducts`.
- Produces: `rootTarget(url: URL, lang: Lang, products: Product[] | null): { location: string; status: 301 | 302 }` — есть `product` и товар найден по точному `id` → 301 на `productPath` с остальными параметрами (без `product`); иначе 302 на `/{lang}` со всеми параметрами, кроме `product`.

- [ ] **Step 1: Write the failing tests.** Unit: `?product=f01` → `{ location: '/ru/product/uglovoy-divan-milan-f01', status: 301 }`; `?product=f01&utm=x` → `…-f01?utm=x`; `?product=zz` → `{ '/ru', 302 }`; `?utm=x` → `/ru?utm=x`; `products: null` с `?product=f01` → `/ru`. E2E: `request.get('/?product=t01', { maxRedirects: 0, headers: { cookie: 'lang=uz' } })` → 301, `location` на `/uz/product/…-t01`; в браузере `/?product=f01` приводит на страницу товара с `h1`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: Implement.** `+server.ts`: `getProducts()` запрашивается только при наличии `product`; ошибка → `null`. Заголовки ответа — как сейчас (`no-store`, `vary`).
- [ ] **Step 4:** все тесты → PASS. Из списка мелких замечаний документа оставшейся работы вычеркнуть «Корневое перенаправление `/` отбрасывает параметры».
- [ ] **Step 5: Commit** — `git commit -m "Redirect old product links and keep query parameters at the root"`.

---

### Task 8: Поисковики — разметка товара и карта сайта

**Files:**
- Modify: `web/src/lib/seo.ts`, `web/src/lib/seo.test.ts`, `web/src/lib/components/Seo.svelte`, `web/src/routes/sitemap.xml/+server.ts`, `web/src/routes/[lang=lang]/product/[ref]/+page.svelte`, `web/tests/seo.spec.ts`

**Interfaces:**
- Produces:
  - `productJsonLd(product: Product, a: { lang: Lang; url: string; origin: string }): object` — `@type: Product`, `name`, `brand {@type: Brand}`, `sku: id`, `image` (абсолютные адреса `galleryImages`), `url`; при `minPrice !== null` — `offers: { @type: AggregateOffer, lowPrice, priceCurrency: 'UZS', offerCount: offersCount, availability: 'https://schema.org/InStock' }`; при `reviews > 0` — `aggregateRating { ratingValue, reviewCount }`
  - `jsonLdScript(data: object): string` — `<script type="application/ld+json">…</script>` с экранированием `<` → `<`, `>` → `>`, `&` → `&`, U+2028, U+2029
  - `sitemapXml(origin: string, paths: string[]): string` — сигнатура меняется: на вход готовые пути
  - `Seo.svelte` получает `jsonLd?: object`, рисует его через `{@html jsonLdScript(jsonLd)}` только при `page.data.indexable`

- [ ] **Step 1: Write the failing tests.** Unit: `jsonLdScript({ name: '</script><img src=x onerror=alert(1)>' })` не содержит `</script><img`, а `JSON.parse` содержимого между тегами возвращает исходное имя; `productJsonLd` для товара без `minPrice` — без `offers`, без отзывов — без `aggregateRating`; в `offers` нет никаких цен, кроме `lowPrice`; `sitemapXml` перечисляет переданные пути и экранирует `&`. E2E (`seo.spec.ts`): при выключенной индексации (как сейчас на стенде) на странице товара есть `noindex` и нет `application/ld+json`; канонический адрес и `hreflang` указывают на адреса товара на трёх языках с их `{slug}` (`/uz/product/burchak-divan-milan-f01`, `/en/product/corner-sofa-milan-f01`).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: Implement.** `alternates` на странице товара должен давать адрес со slug нужного языка: `Seo` получает необязательный `alternatesFor?: (lang: Lang) => string`, страница товара передаёт `(l) => productPath(product, l)`. Карта сайта: для каждого языка — главная, категории, `productPath` каждого товара (`getProducts()`).
- [ ] **Step 4:** все тесты → PASS. Временный запуск с `ALLOW_INDEXING=1` и `ARZONOL_DEMO=0` вручную: на странице товара есть `application/ld+json` с `lowPrice` и `priceCurrency: "UZS"`, `sitemap.xml` содержит 3 × (1 + 3 + 36) = 120 адресов.
- [ ] **Step 5: Commit** — `git commit -m "Add product structured data and product URLs to the sitemap"`.

---

### Task 9: Сверка, вес, итоги этапа

**Files:**
- Create: `web/tests/product-parity.spec.ts`, `web/tests/weight.spec.ts`
- Modify: `docs/superpowers/specs/2026-12-12-sveltekit-migration-design.md` (строка этапа 2 в разделе 7), `docs/superpowers/plans/2026-12-12-sveltekit-remaining-work.md` (разделы 2, 4, 5), `README.md` (раздел «Новая витрина»)

- [ ] **Step 1: Write the tests.**
  - `product-parity.spec.ts` по образцу `catalogue-parity.spec.ts`: на 375 и 1280, на трёх языках открыть товар `f01` в старой витрине (`http://127.0.0.1:8100/?product=f01`) и в новой (клик по карточке). Совпадают размеры и стили `.sheet`, `.sheet__photo`, `.sheet__thumbs`, `.sheet__brand`, `.sheet__title`, `.sheet__rating`, `.sheet__offers-heading`, `.offer-row--skeleton >> nth=0`, `.offers-gate__card`, `.sheet__actions`, `.sheet__close`; число строк-заглушек одинаковое. Не сверяются: текст цены и `.offers-gate` (изменены по замыслу), блок AI (этап 4). Плюс сверка карточки: `.card >> nth=0 >> .card__open` — те же размеры и стили, что в старой витрине (ссылка вместо кнопки).
  - `weight.spec.ts`: открыть `/ru/product/uglovoy-divan-milan-f01`, собрать тела всех ответов с `content-type` JavaScript, сжать `zlib.gzipSync` (уровень 9), сумма ≤ 68 × 1024 байт.
- [ ] **Step 2:** прогнать; любое расхождение — исправить разметку или `app.css`, не тест.
- [ ] **Step 3:** полный прогон `npm test && npm --prefix web run check && npm run test:e2e` → всё зелёное; записать числа тестов.
- [ ] **Step 4:** обновить документы: этап 2 в таблице раздела 7 проекта — «сделано, ждёт просмотра владельцем»; в документе оставшейся работы — состояние этапа 2, решения этого плана, тексты задачи 2 и скриншоты страницы — в вопросы владельцу; README — адреса товаров.
- [ ] **Step 5: Commit** — `git commit -m "Verify product parity and page weight; record stage 2 state"`.

---

## После задач

- [ ] Независимая проверка всей ветки свежим исполнителем (база — последний коммит `sveltekit-stage-1`), исправление критичных и важных замечаний: тест, который сначала падает, затем код, затем полный прогон. Мелкие — в список документа оставшейся работы.
- [ ] Владельцу: отдельная страница товара (скриншоты 1280 и 375, три языка), тексты задачи 2, решения этого плана.
