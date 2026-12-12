# Переезд на SvelteKit, этап 0 «Основа» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** API отдаёт гостю самую низкую цену и ничего больше, а в папке `web/` работает проект SvelteKit, который на трёх языках рисует каркас страницы (шапка, подвал, нижняя панель, cookie-баннер, тосты, переключатели языка, региона и темы), неотличимый от каркаса старой витрины.

**Architecture:** FastAPI остаётся API и продолжает отдавать `/assets/...`; SvelteKit-сервер запрашивает у него справочники каталога по GET без cookie и рисует гостевой HTML. Стили старой витрины подключаются по тем же адресам `/assets/css/...` без копирования, компоненты повторяют разметку и классы `frontend/index.html`. Старая витрина в `frontend/` не меняется.

**Tech Stack:** SvelteKit 3, Svelte 5 (руны), TypeScript 6, Vite 8, `@sveltejs/adapter-node` 6, Vitest 5, Playwright; FastAPI + SQLite, `unittest`.

**Spec:** `docs/superpowers/specs/2026-12-12-sveltekit-migration-design.md` — этот план реализует строку «0. Основа» раздела 7. Этапы 1–5 получают свои планы после завершения предыдущего.

## Global Constraints

- Node не ниже 22.17. TypeScript — ветка 6.x: `@sveltejs/kit` 3.5 требует `^6.0.0 || ^7.1.0`, а 7.0.x под это не подходит.
- **SvelteKit 3, а не 2.** Нельзя: `svelte.config.js`, `$lib/...`, `$app/stores`, каталог `src/params/`, `$env/*`, `pushState`/`replaceState`. Нужно: настройки в `vite.config.ts` через `sveltekit({...})`, импорты `#lib/...`, `$app/state`, один файл `src/params.ts`, `src/env.ts` + `$app/env/private`, `goto(url, { replace, shallow })`. При сомнении источник истины — типы установленного пакета и https://svelte.dev/docs/kit.
- Файлы в `frontend/` не изменяются. `npm test` в корне (14 тестов Python, 9 тестов Node) проходит после каждой задачи.
- `styles.css` и `theme-tsennik.css` не копируются и не правятся: новая витрина подключает их по адресам `/assets/css/styles.css` и `/assets/css/theme-tsennik.css`. Новые правила — только в `web/src/app.css`.
- Компоненты повторяют разметку, классы, `id` и `data-*` из `frontend/index.html`. Перевод — вызовом `t(...)`, а не атрибутами `data-i18n`.
- Ключи и тексты словаря не меняются: 246 ключей в каждом из трёх языков.
- Ключи `localStorage` и формат значений не меняются: все `arzonol:*` хранят JSON, кроме `arzonol:lang` — там строка без кавычек.
- Язык по умолчанию — `ru`.
- Сервер SvelteKit обращается к FastAPI только методом GET и никогда не передаёт cookie.
- Данные из API никогда не выводятся через `{@html ...}`.
- Политика CSP страниц SvelteKit: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`. Служебные скрипты SvelteKit разрешаются nonce или хешем, `unsafe-inline` для скриптов запрещён.
- Прокси разработки не подменяет `Host`: FastAPI сверяет `Origin` с адресом запроса.
- Вся работа — в ветке `sveltekit-stage-0`. В `main` не пушить: push запускает выкладку. Задание `deploy` в `.github/workflows/tests.yml` не менять.
- Комментарии в коде — по-русски, как в репозитории.

## Review Focus

Пять случаев, о которых проект молчит, но на которые наткнётся человек. Каждый закреплён тестом в задаче-владельце.

1. **Чужой или странный язык в адресе** (`/de`, `/UZ`, `/ru/нет-такой`, `/uz/`): ожидается 404 или перенаправление на адрес без косой черты, но не 500. → Задача 7.
2. **Мусор в `Accept-Language` и в cookie `lang`** (пусто, `*`, строка в 10 000 знаков, `<script>`): ожидается язык по умолчанию, без ошибки. → Задача 7.
3. **`localStorage` недоступен или в нём мусор** (приватный режим, `{bad`, неизвестный регион): каркас рисуется со значениями по умолчанию. → Задача 9.
4. **API не отвечает, пока SvelteKit рисует страницу:** ожидается страница ошибки с кнопкой «Повторить загрузку» и статусом 503, а не зависание. → Задача 8.
5. **Товар без предложений в наличии и странные идентификаторы товара** (`%00`, 500 знаков, кавычка): `minPrice` равен `null`; по одному товару — 404, а не 500. → Задачи 1 и 2.

---

## Перед началом

- [ ] Создать ветку и зафиксировать документы:

```bash
git checkout -b sveltekit-stage-0
git add docs/superpowers
git commit -m "Add SvelteKit migration design and stage 0 plan"
```

- [ ] Убедиться, что исходное состояние зелёное: `npm test` → 14 тестов Python `OK`, 9 тестов Node `pass`.

## Файлы этапа

| Файл | Ответственность |
|---|---|
| `backend/catalog_routes.py` | `minPrice`, порядок `availability` для гостя, один товар |
| `backend/ai.py` | сборка комплекта не называет гостю площадку |
| `backend/config.py`, `backend/main.py` | признак `demo` из настройки |
| `tests/test_api.py` | тесты всего перечисленного |
| `web/vite.config.ts` | адаптер, CSP, прокси на FastAPI, тесты |
| `web/src/app.html`, `web/src/app.css`, `web/static/theme-init.js` | оболочка документа, правила из блока `<style>` старой страницы, тема до первой отрисовки |
| `web/src/lib/i18n/` | словари, перевод, форматирование, выбор и запоминание языка |
| `web/src/params.ts`, `web/src/hooks.server.ts`, `web/src/routes/+server.ts` | язык в адресе, заголовки безопасности, перенаправление с `/` |
| `web/src/lib/server/api.ts`, `web/src/lib/types.ts`, `web/src/env.ts` | чтение справочников из FastAPI |
| `web/src/lib/storage.ts`, `web/src/lib/state/*.svelte.ts` | `localStorage` со старыми ключами; тема, регион, тосты |
| `web/src/lib/components/*.svelte` | части каркаса |
| `web/src/routes/+layout.ts`, `+layout.svelte`, `+error.svelte`, `[lang=lang]/...` | загрузка словаря, каркас, страница ошибки |
| `web/tests/*.spec.ts`, `web/playwright.config.ts`, `web/tests/start-api.mjs` | сквозные тесты на собранной витрине с временной базой |

---

### Task 1: `minPrice` для всех и нейтральный порядок магазинов для гостя

**Files:**
- Modify: `backend/catalog_routes.py`
- Test: `tests/test_api.py`

**Interfaces:**
- Produces: в ответе `GET /api/products` у каждого товара поле `minPrice: int | None`. Функция `product_payload(row, offers: list[dict], history: list[dict], images: list[str], unlocked: bool, platform_names: dict[str, str]) -> dict` в `catalog_routes.py` — один товар в виде, в котором его отдаёт API; её использует задача 2.

- [ ] **Step 1: Написать падающие тесты** — добавить в класс `APIRegressionTests`:

```python
    def test_min_price_is_open_and_is_the_cheapest_in_stock_offer(self):
        with closing(sqlite3.connect(self.db)) as conn:
            expected = dict(conn.execute(
                "SELECT product_id, MIN(price) FROM offers WHERE in_stock=1 GROUP BY product_id"))
        for cookie in (None, self.member):
            for p in self.request('/api/products', cookie=cookie)[1]['products']:
                self.assertEqual(p['minPrice'], expected.get(p['id']), p['id'])
        for p in self.request('/api/products')[1]['products']:
            self.assertEqual((p['offers'], p['history']), ([], []))

    def test_min_price_is_null_without_stock(self):
        def cleanup():
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("DELETE FROM offers WHERE product_id='zz-nostock'")
                conn.execute("DELETE FROM products WHERE id='zz-nostock'")
        self.addCleanup(cleanup)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("INSERT INTO products (id, category_id, brand, title_ru, title_uz, title_en, image) "
                         "VALUES ('zz-nostock','mebel','Test','Нет','Yoq','None','/assets/img/logo.png')")
            conn.execute("INSERT INTO offers (product_id, platform_id, price, in_stock) VALUES ('zz-nostock','uzum',100,0)")
        product = next(p for p in self.request('/api/products')[1]['products'] if p['id'] == 'zz-nostock')
        self.assertIsNone(product['minPrice'])
        self.assertEqual(product['offersCount'], 1)

    def test_guest_availability_does_not_reveal_price_order(self):
        with closing(sqlite3.connect(self.db)) as conn:
            names = dict(conn.execute("SELECT id, name FROM platforms"))
            by_price = {}
            for pid, plat in conn.execute("SELECT product_id, platform_id FROM offers ORDER BY price"):
                by_price.setdefault(pid, []).append(plat)
        guest = {p['id']: [a['platform'] for a in p['availability']]
                 for p in self.request('/api/products')[1]['products']}
        for pid, plats in guest.items():
            self.assertEqual(plats, sorted(plats, key=lambda x: names[x].casefold()), pid)
        self.assertTrue(any(guest[pid] != by_price[pid] for pid in guest if pid in by_price))
        for p in self.request('/api/products', cookie=self.member)[1]['products']:
            prices = [o['price'] for o in p['offers']]
            self.assertEqual(prices, sorted(prices), p['id'])
            self.assertEqual([a['platform'] for a in p['availability']], [o['platform'] for o in p['offers']])
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `python3 -m unittest discover -s tests -k min_price -k availability_does_not -v`
Expected: FAIL — `KeyError: 'minPrice'` и несовпадение порядка.

- [ ] **Step 3: Реализовать.** Вынести сборку одного товара из тела `products()` в `product_payload(...)` с сигнатурой из блока Interfaces. `minPrice` — минимум `price` среди предложений с `inStock`, иначе `None`. `availability`: при `unlocked` — в порядке `offers` (по цене, как сейчас), иначе — по `platform_names[platform].casefold()`. `offers` и `history` гостю — пустые списки, как сейчас.

- [ ] **Step 4: Убедиться, что всё проходит**

Run: `python3 -m unittest discover -s tests -v`
Expected: `OK`, 17 тестов.

- [ ] **Step 5: Commit**

```bash
git add backend/catalog_routes.py tests/test_api.py
git commit -m "Expose lowest price to guests without revealing the cheapest shop"
```

---

### Task 2: `GET /api/products/{id}`

**Files:**
- Modify: `backend/catalog_routes.py`
- Test: `tests/test_api.py`

**Interfaces:**
- Consumes: `product_payload(...)` из задачи 1; `ensure_product(db, product_id)` из `backend/dependencies.py` (бросает 404 «Товар не найден»).
- Produces: `GET /api/products/{product_id}` → `{"unlocked": bool, "product": {...}}`, где `product` — тот же объект, что в списке.

- [ ] **Step 1: Написать падающие тесты**

```python
    def test_single_product_matches_list_and_keeps_the_gate(self):
        listed = {p['id']: p for p in self.request('/api/products')[1]['products']}
        status, body, _ = self.request('/api/products/f01')
        self.assertEqual(status, 200)
        self.assertFalse(body['unlocked'])
        self.assertEqual(body['product'], listed['f01'])
        self.assertEqual((body['product']['offers'], body['product']['history']), ([], []))
        status, member, _ = self.request('/api/products/f01', cookie=self.member)
        self.assertTrue(member['unlocked'])
        self.assertTrue(member['product']['offers'])
        self.assertTrue(member['product']['history'])

    def test_single_product_unknown_or_odd_id_is_404(self):
        for pid in ('nope', '%00', 'x' * 500, "f01'--"):
            self.assertEqual(self.request(f'/api/products/{pid}')[0], 404, pid)
```

- [ ] **Step 2: Убедиться, что падают**

Run: `python3 -m unittest discover -s tests -k single_product -v`
Expected: FAIL — статус 404 или 405 вместо 200.

- [ ] **Step 3: Реализовать** `product(product_id: str, user=Depends(current_user), db=Depends(get_db))` в `catalog_routes.py`: `ensure_product`, затем запросы только по этому товару и `product_payload`.

- [ ] **Step 4: Убедиться, что проходят**

Run: `python3 -m unittest discover -s tests -v`
Expected: `OK`, 19 тестов.

- [ ] **Step 5: Commit**

```bash
git add backend/catalog_routes.py tests/test_api.py
git commit -m "Add single product endpoint with the same price gate"
```

---

### Task 3: Сборка комплекта не называет гостю площадку

**Files:**
- Modify: `backend/ai.py` (словарь `items` в конце `generate_bundle`, около строки 922)
- Test: `tests/test_api.py`

**Interfaces:**
- Consumes: `ai.generate_bundle(db, query, budget, category_id, lang, unlocked=...)`, `db.connect()`.
- Produces: `items[].platform` равен `None`, когда `unlocked` ложно.

- [ ] **Step 1: Написать падающий тест.** HTTP-адрес без ключа AI отвечает 503, поэтому функция вызывается напрямую в отдельном процессе с тестовой базой:

```python
    def bundle(self, unlocked):
        code = ("import json, ai, db\n"
                f"print(json.dumps(ai.generate_bundle(db.connect(), 'диван', 50000000, 'mebel', 'ru', unlocked={unlocked})))")
        out = subprocess.run([sys.executable, '-c', code], cwd=ROOT/'backend', env=self.env,
                             check=True, capture_output=True, text=True).stdout
        return json.loads(out.strip().splitlines()[-1])

    def test_bundle_builder_does_not_name_the_cheapest_shop_to_guests(self):
        guest, member = self.bundle(False), self.bundle(True)
        self.assertTrue(guest['items'])
        for item in guest['items']:
            self.assertIsNone(item['platform'])
            self.assertIsNone(item['price'])
        self.assertTrue(all(item['platform'] and item['price'] for item in member['items']))
```

- [ ] **Step 2: Убедиться, что падает**

Run: `python3 -m unittest discover -s tests -k bundle_builder -v`
Expected: FAIL — `'uzum' is not None` (или другая площадка).

- [ ] **Step 3: Реализовать:** `"platform": p["platform"] if unlocked else None`.

- [ ] **Step 4: Проверить старую витрину.** На 12.12.2026 `app.js` читает `.platform` только у предложений и у `availability` (строки 344, 378, 1358, 2006, 2226), а у элементов комплекта — нет. Убедиться, что это по-прежнему так: `grep -n "\.platform" frontend/assets/js/app.js`. Если отрисовка комплекта читает `platform` — остановиться и сообщить: править `frontend/` в этом этапе нельзя.

- [ ] **Step 5: Убедиться, что проходит**

Run: `npm test`
Expected: 20 тестов Python `OK`, 9 тестов Node `pass`.

- [ ] **Step 6: Commit**

```bash
git add backend/ai.py tests/test_api.py
git commit -m "Hide the cheapest shop from guests in bundle builder"
```

---

### Task 4: Признак `demo` управляется настройкой

**Files:**
- Modify: `backend/config.py`, `backend/main.py` (`health`), `backend/catalog_routes.py` (`catalog`), `README.md` (таблица «Конфигурация»), `.env.example`
- Test: `tests/test_api.py`

**Interfaces:**
- Produces: `config.DEMO: bool` — `os.environ.get("ARZONOL_DEMO", "1") != "0"`. `/api/health` и `/api/catalog` отдают `"demo": DEMO`. Функция уровня модуля в `tests/test_api.py`: `start_server(env: dict, log_path: Path) -> tuple[subprocess.Popen, str]` — запускает uvicorn на свободном порту, ждёт `/api/health`, возвращает процесс и базовый адрес.

- [ ] **Step 1: Вынести запуск сервера** из `setUpClass` (выбор порта, `Popen`, ожидание `/api/health`) в `start_server(...)` и вызвать её из `setUpClass`. Поведение не меняется.

Run: `python3 -m unittest discover -s tests -v` → `OK`, 20 тестов.

- [ ] **Step 2: Написать падающий тест**

```python
    def test_demo_flag_follows_the_setting(self):
        self.assertTrue(self.request('/api/health')[1]['demo'])
        self.assertTrue(self.request('/api/catalog')[1]['demo'])
        log = Path(self.tmp.name) / 'nodemo.log'
        proc, base = start_server({**self.env, 'ARZONOL_DEMO': '0'}, log)
        self.addCleanup(lambda: (proc.terminate(), proc.wait(timeout=10)))
        for path in ('/api/health', '/api/catalog'):
            with urllib.request.urlopen(base + path, timeout=10) as response:
                self.assertIs(json.loads(response.read())['demo'], False, path)
```

- [ ] **Step 3: Убедиться, что падает**

Run: `python3 -m unittest discover -s tests -k demo_flag -v`
Expected: FAIL — `True is not False`.

- [ ] **Step 4: Реализовать** `DEMO` в `config.py` и использовать в двух ответах. В `README.md` добавить строку таблицы: `ARZONOL_DEMO=0` — «Каталог настоящий: API перестаёт сообщать `demo: true`. По умолчанию включено». В `.env.example` — закомментированную строку `# ARZONOL_DEMO=1`.

- [ ] **Step 5: Убедиться, что проходит**

Run: `npm test`
Expected: 21 тест Python `OK`, 9 тестов Node `pass`.

- [ ] **Step 6: Commit**

```bash
git add backend/config.py backend/main.py backend/catalog_routes.py tests/test_api.py README.md .env.example
git commit -m "Make the demo flag a server setting"
```

---

### Task 5: Проект `web/` и стенд для сквозных тестов

**Files:**
- Create: `web/` (генератором), `web/static/theme-init.js`, `web/src/app.css`, `web/playwright.config.ts`, `web/tests/start-api.mjs`, `web/tests/smoke.spec.ts`, `web/src/lib/theme-init.test.ts`
- Modify: `web/vite.config.ts`, `web/src/app.html`, `web/src/routes/+layout.svelte`, `web/package.json`, `web/.gitignore`, `.gitignore`, `package.json`

**Interfaces:**
- Produces: команды `npm --prefix web run dev | build | preview | check | test:unit | test:e2e`. Переменная окружения `API_ORIGIN` (по умолчанию `http://127.0.0.1:8000`) задаёт адрес FastAPI для прокси. Сквозные тесты идут на `http://localhost:4173` (собранная витрина через `vite preview`) с FastAPI на `127.0.0.1:8100` и свежей базой.

- [ ] **Step 1: Создать проект**

```bash
npx sv create web --template minimal --types ts --no-add-ons --install npm
cd web && npm i -D @sveltejs/adapter-node vitest @playwright/test && npx playwright install chromium
```

Проверить `web/package.json`: `@sveltejs/kit` 3.x, `typescript` 6.x (если встала 7.0.x — `npm i -D typescript@^6`).

- [ ] **Step 2: Вернуть `src/lib` в git.** Корневой `.gitignore` игнорирует любой каталог `lib/`. Дописать в его конец:

```gitignore
# SvelteKit: исходники новой витрины лежат в web/src/lib
!web/src/lib/
```

Run: `mkdir -p web/src/lib && touch web/src/lib/probe.ts && git check-ignore -v web/src/lib/probe.ts; rm web/src/lib/probe.ts`
Expected: вывод пуст (файл не игнорируется).

В `web/.gitignore` добавить `/test-results` и `/playwright-report`.

- [ ] **Step 3: Записать `web/vite.config.ts`**

```ts
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-node';
import { defineConfig } from 'vitest/config';

const api = process.env.API_ORIGIN ?? 'http://127.0.0.1:8000';
// Host не подменяем: FastAPI сверяет Origin с адресом, по которому пришёл запрос
const proxy = Object.fromEntries(
	['/api', '/assets', '/admin', '/favicon.ico'].map((path) => [path, { target: api, changeOrigin: false }])
);

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline', 'https://fonts.googleapis.com'],
					'font-src': ['self', 'https://fonts.gstatic.com'],
					'img-src': ['self', 'data:', 'https:'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'frame-ancestors': ['none'],
					'form-action': ['self']
				}
			}
		})
	],
	server: { proxy },
	preview: { proxy },
	test: { include: ['src/**/*.test.ts'] }
});
```

Если генератор создал `adapter-auto` — удалить его из `package.json`.

- [ ] **Step 4: Записать `web/src/app.html`.** Порядок в `<head>` повторяет `frontend/index.html`: общие стили идут до `%sveltekit.head%`, чтобы `app.css` оказался после них, как блок `<style>` на старой странице.

```html
<!doctype html>
<html lang="ru">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
		<meta name="theme-color" media="(prefers-color-scheme: light)" content="#edefee" />
		<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f1110" />
		<script src="%sveltekit.assets%/theme-init.js"></script>
		<link rel="icon" type="image/png" href="/assets/img/logo.png" />
		<link rel="preconnect" href="https://fonts.googleapis.com" />
		<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
		<link href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700&family=Sofia+Sans+Extra+Condensed:wght@700;800&display=swap" rel="stylesheet" />
		<link rel="stylesheet" href="/assets/css/styles.css" />
		<link rel="stylesheet" href="/assets/css/theme-tsennik.css" />
		%sveltekit.head%
	</head>
	<body data-sveltekit-preload-data="hover">
		<div style="display: contents">%sveltekit.body%</div>
	</body>
</html>
```

- [ ] **Step 5: Тема и правила из блока `<style>`.** Скопировать `frontend/assets/js/theme-init.js` в `web/static/theme-init.js` байт в байт. В `web/src/app.css` перенести правила из `frontend/index.html`, строки 22–34 (`svg { width: 20px; height: 20px; vertical-align: middle }` и `box-sizing` для `header, main, section, nav, footer`). Импортировать `app.css` в `web/src/routes/+layout.svelte`.

- [ ] **Step 6: Написать тест логики** `web/src/lib/theme-init.test.ts` — копия не должна разойтись с оригиналом, пока живы обе витрины:

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('theme-init.js is the same file as in the old storefront', () => {
	expect(readFileSync('static/theme-init.js', 'utf8')).toBe(
		readFileSync('../frontend/assets/js/theme-init.js', 'utf8')
	);
});
```

Добавить в `web/package.json` скрипты `"test:unit": "vitest run"` и `"test:e2e": "playwright test"`.

Run: `npm --prefix web run test:unit`
Expected: PASS, 1 тест.

- [ ] **Step 7: Стенд.** `web/tests/start-api.mjs`: удаляет `<tmpdir>/arzonol-e2e.db` вместе с `-shm` и `-wal`, запускает в `../backend` `seed.py`, затем `uvicorn main:app --host 127.0.0.1 --port 8100` с окружением `ARZONOL_LOAD_ENV=0`, `ARZONOL_DB_PATH=<tmpdir>/arzonol-e2e.db`, `OPENROUTER_API_KEY=` (пусто); интерпретатор — `process.env.PYTHON ?? 'python3'`; `SIGTERM` и `SIGINT` передаёт дочернему процессу.

`web/playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests',
	use: { baseURL: 'http://localhost:4173' },
	webServer: [
		{ command: 'node tests/start-api.mjs', url: 'http://127.0.0.1:8100/api/health', reuseExistingServer: false },
		{
			command: 'npm run build && npm run preview',
			env: { API_ORIGIN: 'http://127.0.0.1:8100' },
			url: 'http://localhost:4173',
			reuseExistingServer: false
		}
	]
});
```

- [ ] **Step 8: Написать сквозной тест** `web/tests/smoke.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('page loads shared styles under the CSP', async ({ page }) => {
	const violations: string[] = [];
	page.on('console', (message) => {
		if (/content security policy/i.test(message.text())) violations.push(message.text());
	});
	const response = await page.goto('/');
	expect(response!.status()).toBe(200);
	const csp = response!.headers()['content-security-policy'];
	expect(csp).toContain("script-src 'self'");
	expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
	expect(csp).toContain("frame-ancestors 'none'");
	// общий файл стилей старой витрины применился: он задаёт переменную цвета
	expect(await page.evaluate(() =>
		getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim()
	)).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
	// правило из app.css: значки 20×20
	expect(await page.evaluate(() => {
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		document.body.append(svg);
		return getComputedStyle(svg).width;
	})).toBe('20px');
	// атрибут style не заблокирован политикой: витрина им пользуется (`style="--shop:…"`)
	expect(await page.evaluate(() => {
		const probe = document.createElement('div');
		probe.setAttribute('style', 'width: 7px');
		document.body.append(probe);
		return getComputedStyle(probe).width;
	})).toBe('7px');
	expect(violations).toEqual([]);
});
```

- [ ] **Step 9: Запустить**

Run: `npm --prefix web run test:e2e`
Expected: PASS, 1 тест. Если падает проверка `7px` — SvelteKit добавил nonce в `style-src`, и `unsafe-inline` перестал действовать: добавить директиву `'style-src-attr': ['unsafe-inline']` и повторить.

Run: `npm --prefix web run check`
Expected: 0 ошибок.

- [ ] **Step 10: Корневые команды.** В корневом `package.json`: `"dev:web": "npm --prefix web run dev"`, `"test:web": "npm --prefix web run test:unit"`, `"test:e2e": "npm --prefix web run test:e2e"`; в конец `"test"` дописать `&& npm run test:web`.

Run: `npm test`
Expected: 21 тест Python, 9 тестов Node, 1 тест Vitest — всё проходит.

- [ ] **Step 11: Commit**

```bash
git add .gitignore package.json web
git commit -m "Scaffold SvelteKit storefront with shared styles, CSP and e2e harness"
```

---

### Task 6: Словарь и форматирование

**Files:**
- Create: `web/src/lib/i18n/index.ts`, `web/src/lib/i18n/ru.ts`, `uz.ts`, `en.ts`
- Test: `web/src/lib/i18n/index.test.ts`

**Interfaces:**
- Produces (`#lib/i18n`):

```ts
export type Lang = 'ru' | 'uz' | 'en';
export const LANGS: readonly { id: Lang; label: string; name: string }[]; // RU/Русский, UZ/O'zbekcha, EN/English
export const DEFAULT_LANG: Lang; // 'ru'
export function isLang(value: unknown): value is Lang;
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type Dict = Record<string, string | PluralForms>;
export type Localized = Record<Lang, string>;
export interface Translator {
	readonly lang: Lang;
	t(key: string): string; // нет ключа → сам ключ; у ключа с формами → forms.other
	tr(field: string | Localized): string; // нет значения для языка → ru
	plural(key: string, n: number): string;
	fill(key: string, vars: Record<string, string | number>): string; // подставляет {name}
	money(amount: number): string;
	formatPriceFrom(amount: number): string;
	formatSavings(amount: number, percent: number): string;
	formatDelivery(days: number): string;
}
export function createTranslator(lang: Lang, dict: Dict): Translator;
export function loadDict(lang: Lang): Promise<Dict>; // динамический импорт одного файла языка
```

- [ ] **Step 1: Написать падающие тесты** `web/src/lib/i18n/index.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { createTranslator, isLang, loadDict, type Lang, type Localized } from './index';

const make = async (lang: Lang) => createTranslator(lang, await loadDict(lang));
const N = ' '; // разделитель разрядов
const B = ' '; // перед валютой

test('three dictionaries have the same 246 keys', async () => {
	const [ru, uz, en] = await Promise.all((['ru', 'uz', 'en'] as const).map(loadDict));
	expect(Object.keys(ru)).toHaveLength(246);
	expect(Object.keys(uz).sort()).toEqual(Object.keys(ru).sort());
	expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
});

describe('prices', () => {
	test('ru', async () => {
		const i = await make('ru');
		expect(i.money(8900000)).toBe(`8${N}900${N}000${B}сум`);
		expect(i.money(0)).toBe(`0${B}сум`);
		expect(i.formatPriceFrom(8900000)).toBe(`от 8${N}900${N}000${B}сум`);
		expect(i.formatSavings(1300000, 13)).toBe(`выгода до 1${N}300${N}000${B}сум (13%)`);
	});
	test('uz puts the word after the price', async () => {
		const i = await make('uz');
		expect(i.formatPriceFrom(8900000)).toBe(`8${N}900${N}000${B}so'm dan`);
		expect(i.formatSavings(1300000, 13)).toBe(`foyda 1${N}300${N}000${B}so'm (13%)`);
	});
	test('en', async () => {
		const i = await make('en');
		expect(i.formatPriceFrom(8900000)).toBe(`from 8${N}900${N}000${B}UZS`);
		expect(i.formatSavings(1300000, 13)).toBe(`save up to 1${N}300${N}000${B}UZS (13%)`);
	});
});

test('plural forms', async () => {
	const ru = await make('ru');
	expect([1, 2, 5, 11, 21].map((n) => ru.plural('count', n))).toEqual(['товар', 'товара', 'товаров', 'товаров', 'товар']);
	expect(ru.formatDelivery(1)).toBe('1 дн.');
	const en = await make('en');
	expect([1, 2].map((n) => en.plural('count', n))).toEqual(['product', 'products']);
	expect([en.formatDelivery(1), en.formatDelivery(2)]).toEqual(['1 day', '2 days']);
	expect((await make('uz')).formatDelivery(5)).toBe('5 kun');
});

test('lookups', async () => {
	const uz = await make('uz');
	expect(uz.t('nav.home')).toBe('Bosh sahifa');
	expect(uz.t('html.lang')).toBe('uz');
	expect(uz.t('no.such.key')).toBe('no.such.key');
	expect(uz.tr('plain')).toBe('plain');
	expect(uz.tr({ ru: 'а', uz: 'b', en: 'c' })).toBe('b');
	expect(uz.tr({ ru: 'а' } as Localized)).toBe('а');
	const filled = uz.fill('favorites.clearConfirm', { n: 3 });
	expect(filled).toContain('3');
	expect(filled).not.toContain('{n}');
});

test('isLang', () => {
	expect(['ru', 'uz', 'en'].every(isLang)).toBe(true);
	expect([undefined, '', 'UZ', 'de', 'ru-RU', 42].some(isLang)).toBe(false);
});
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm --prefix web run test:unit`
Expected: FAIL — модуль `./index` не найден.

- [ ] **Step 3: Сгенерировать словари** из старого файла, не переписывая руками (из корня репозитория):

```bash
node -e "
const vm=require('vm'),fs=require('fs');
const c=vm.createContext({localStorage:{getItem(){return null},setItem(){}},navigator:{language:'ru'},document:{documentElement:{}},Intl});
vm.runInContext(fs.readFileSync('frontend/assets/js/i18n.js','utf8')+';globalThis.T=TRANSLATIONS;',c);
for (const lang of ['ru','uz','en']) fs.writeFileSync('web/src/lib/i18n/'+lang+'.ts',
  'import type { Dict } from \'./index\';\n\nexport default ' + JSON.stringify(c.T[lang], null, '\t') + ' satisfies Dict;\n');
"
```

- [ ] **Step 4: Реализовать `index.ts`** по сигнатурам выше, перенося поведение из `frontend/assets/js/i18n.js`, строки 822–862 (`t`, `tr`, `plural`, `money`, `formatPriceFrom`, `formatSavings`, `formatDelivery`) и `fill` из `app.js`, строка 335. Выражение из `money` (строка 847) перенести без изменений: в двух его регулярных выражениях стоят не обычные пробелы (U+00A0 → пробел → U+202F). Тексты из `AI_COPY` и названия месяцев в этот этап не входят.

- [ ] **Step 5: Убедиться, что проходят**

Run: `npm --prefix web run test:unit && npm --prefix web run check`
Expected: PASS, 8 тестов; 0 ошибок типов.

- [ ] **Step 6: Commit**

```bash
git add web/src/lib/i18n
git commit -m "Port dictionaries and formatting to the SvelteKit storefront"
```

---

### Task 7: Язык в адресе

**Files:**
- Create: `web/src/lib/i18n/detect.ts`, `web/src/lib/i18n/remember.ts`, `web/src/lib/i18n/context.svelte.ts`, `web/src/params.ts`, `web/src/hooks.server.ts`, `web/src/routes/+server.ts`, `web/src/routes/+layout.ts`, `web/src/routes/[lang=lang]/+layout.svelte`, `web/src/routes/[lang=lang]/+page.svelte`, `web/src/lib/components/LangSwitch.svelte`
- Modify: `web/src/app.html` (`<html lang="%lang%">`), `web/src/routes/+layout.svelte`; удалить созданный генератором `web/src/routes/+page.svelte`
- Test: `web/src/lib/i18n/detect.test.ts`, `web/tests/lang.spec.ts`

**Interfaces:**
- Consumes: `#lib/i18n` из задачи 6.
- Produces:

```ts
// #lib/i18n/detect
export function pickLang(cookieLang: string | undefined, acceptLanguage: string | null): Lang;
export function swapLang(url: { pathname: string; search: string; hash: string }, lang: Lang): string;
// #lib/i18n/remember — только в браузере
export function rememberLang(lang: Lang): void; // cookie lang=…; Path=/; Max-Age=31536000; SameSite=Lax + localStorage arzonol:lang (строка без кавычек)
export function migrateStoredLang(current: Lang): Lang | null; // нет cookie lang и в localStorage (arzonol:lang, затем bozor:lang) лежит язык → ставит cookie; возвращает его, если он не равен current
// #lib/i18n/context.svelte
export function provideI18n(get: () => Translator): void;
export function useI18n(): Translator; // следует за сменой языка
```

- Данные корневого макета `web/src/routes/+layout.ts`: `{ lang: Lang; dict: Dict }`, где `lang` — параметр адреса или `'ru'`.
- `rememberLang` и `migrateStoredLang` обращаются к `localStorage` и `document.cookie` только внутри `try/catch`: в приватном режиме хранилище бросает исключение, а каркас обязан нарисоваться (проверяется в задаче 9).
- Правило `pickLang`: годная cookie → она; иначе первые две буквы первого языка из `Accept-Language`, если это `ru`/`uz`/`en`; иначе `'ru'`. Остальные языки заголовка не рассматриваются — так ведёт себя старая витрина.

- [ ] **Step 1: Написать падающие тесты логики** `web/src/lib/i18n/detect.test.ts`:

```ts
import { expect, test } from 'vitest';
import { pickLang, swapLang } from './detect';

test('cookie wins, then the first browser language, then ru', () => {
	expect(pickLang('uz', 'ru-RU,ru;q=0.9')).toBe('uz');
	expect(pickLang(undefined, 'uz-Latn-UZ,ru;q=0.9')).toBe('uz');
	expect(pickLang(undefined, 'en-US,en;q=0.9,uz;q=0.8')).toBe('en');
	expect(pickLang(undefined, 'de-DE,uz;q=0.9')).toBe('ru');
});

test('garbage falls back to ru', () => {
	for (const header of [null, '', '*', ';;;', 'x'.repeat(10000)]) expect(pickLang(undefined, header)).toBe('ru');
	for (const cookie of ['xx', 'UZ', '<script>', '']) expect(pickLang(cookie, null)).toBe('ru');
	expect(pickLang('xx', 'en')).toBe('en');
});

test('swapLang replaces only the language segment', () => {
	expect(swapLang({ pathname: '/ru', search: '', hash: '' }, 'uz')).toBe('/uz');
	expect(swapLang({ pathname: '/ru/search', search: '?q=divan', hash: '#top' }, 'en')).toBe('/en/search?q=divan#top');
	expect(swapLang({ pathname: '/ru/category/ru', search: '', hash: '' }, 'uz')).toBe('/uz/category/ru');
});
```

- [ ] **Step 2: Написать падающие сквозные тесты** `web/tests/lang.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('root redirects by browser language', async ({ browser }) => {
	const context = await browser.newContext({ locale: 'uz-UZ' });
	const page = await context.newPage();
	await page.goto('/');
	await expect(page).toHaveURL(/\/uz$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await context.close();
});

test('root redirect prefers the lang cookie and is not cached', async ({ browser, request }) => {
	const context = await browser.newContext({ locale: 'ru-RU' });
	await context.addCookies([{ name: 'lang', value: 'en', url: 'http://localhost:4173' }]);
	const page = await context.newPage();
	await page.goto('/');
	await expect(page).toHaveURL(/\/en$/);
	await context.close();
	const raw = await request.get('/', { maxRedirects: 0 });
	expect(raw.status()).toBe(302);
	expect(raw.headers()['cache-control']).toBe('no-store');
});

test('server html carries the language and security headers', async ({ request }) => {
	const response = await request.get('/uz');
	expect(await response.text()).toContain('<html lang="uz"');
	expect(response.headers()['x-content-type-options']).toBe('nosniff');
	expect(response.headers()['x-frame-options']).toBe('DENY');
	expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
});

test('unknown languages and paths are 404, not 500', async ({ request }) => {
	for (const path of ['/de', '/UZ', '/ru/no-such-page', '/ru-RU']) expect((await request.get(path)).status(), path).toBe(404);
	const slash = await request.get('/uz/');
	expect(slash.status()).toBe(200);
	expect(slash.url()).toMatch(/\/uz$/);
});

test('switching language changes the address and is remembered', async ({ page, context }) => {
	await page.goto('/ru');
	await page.click('.lang__btn[data-lang="uz"]');
	await expect(page).toHaveURL(/\/uz$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
	await expect(page.locator('.lang__btn.is-active')).toHaveText('UZ');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:lang'))).toBe('uz');
	expect((await context.cookies()).find((c) => c.name === 'lang')?.value).toBe('uz');
});

test('language saved by the old storefront survives the move', async ({ browser }) => {
	const context = await browser.newContext({ locale: 'ru-RU' });
	await context.addInitScript(() => localStorage.setItem('arzonol:lang', 'uz'));
	const page = await context.newPage();
	await page.goto('/');
	await expect(page).toHaveURL(/\/uz$/);
	expect((await context.cookies()).find((c) => c.name === 'lang')?.value).toBe('uz');
	await context.close();
});
```

- [ ] **Step 3: Убедиться, что падают**

Run: `npm --prefix web run test:unit; npm --prefix web run test:e2e`
Expected: FAIL — нет модуля `./detect`; сквозные тесты языка не проходят.

- [ ] **Step 4: Реализовать.**
  - `detect.ts`, `remember.ts`, `context.svelte.ts` — по сигнатурам.
  - `src/params.ts` — сопоставитель `lang`, принимает ровно `ru`, `uz`, `en` с учётом регистра (синтаксис `defineParams`: https://svelte.dev/docs/kit/advanced-routing).
  - `src/routes/+server.ts` — `GET` отвечает `new Response(null, { status: 302, headers })` с `location: /<pickLang(...)>`, `cache-control: no-store`, `vary: accept-language, cookie`.
  - `src/hooks.server.ts` — `handle`: через `transformPageChunk` заменяет `%lang%` на параметр языка или `ru`; ставит `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
  - `src/routes/+layout.ts` — возвращает `{ lang, dict: await loadDict(lang) }`.
  - `src/routes/+layout.svelte` — `provideI18n`, импорт `app.css`; после смены языка обновляет `document.documentElement.lang`; при монтировании вызывает `migrateStoredLang` и, получив язык, делает `goto(swapLang(page.url, lang), { replace: true })`.
  - `LangSwitch.svelte` — обёртка `div.lang#lang` с `role="group"` и `aria-label={t('lang.aria')}` (`frontend/index.html`, строка 262), внутри — разметка из `renderLangSwitch` (`app.js`, строки 416–427): три `button.lang__btn` с `data-lang`, `title`, `aria-pressed`, у текущего `is-active`, и `button.lang__cycle` на следующий язык по кругу. Клик: `rememberLang(id)`, затем `goto(swapLang(page.url, id))`. Остаются кнопки, а не ссылки: так выглядят сегодня.
  - `[lang=lang]/+layout.svelte` — пока только `<LangSwitch />` и содержимое страницы; `[lang=lang]/+page.svelte` — `<svelte:head><title>ArzonOL</title></svelte:head>`.

- [ ] **Step 5: Убедиться, что проходят**

Run: `npm --prefix web run test:unit && npm --prefix web run test:e2e && npm --prefix web run check`
Expected: PASS — 11 тестов логики, 7 сквозных; 0 ошибок типов.

- [ ] **Step 6: Commit**

```bash
git add web
git commit -m "Put the language in the URL and carry over the saved choice"
```

---

### Task 8: Справочники каталога и разметка каркаса

**Files:**
- Create: `web/src/env.ts`, `web/src/lib/types.ts`, `web/src/lib/server/api.ts`, `web/src/routes/[lang=lang]/+layout.server.ts`, `web/src/routes/+error.svelte`, `web/src/lib/components/IconSprite.svelte`, `Icon.svelte`, `TopNav.svelte`, `Rail.svelte`, `Footer.svelte`
- Modify: `web/src/routes/[lang=lang]/+layout.svelte`
- Test: `web/src/lib/server/api.test.ts`, `web/tests/shell.spec.ts`

**Interfaces:**
- Consumes: `useI18n()`, `LangSwitch` из задачи 7.
- Produces:

```ts
// #lib/types
export interface Category { id: string; icon: string; glyph: string; label: Localized; hint: Localized }
export interface Platform { id: string; name: string; color: string; site_url: string }
export interface Region { id: string; name: Localized; offset: number }
export interface CatalogRefs { demo: boolean; categories: Category[]; platforms: Platform[]; regions: Region[] }
// #lib/server/api
export function apiGet<T>(path: string, fetchFn?: typeof fetch): Promise<T>;
export function getCatalogRefs(fetchFn?: typeof fetch): Promise<CatalogRefs>;
```

- `apiGet`: вызывает `fetchFn(url: string, init)` — GET на `API_ORIGIN + path`, без cookie и `credentials`, срок 5000 мс через `AbortController` и `setTimeout` (не `AbortSignal.timeout`: им тест со временем не управляет). Ответ 404 → `error(404, 'not-found')`. Сетевая ошибка, истёкший срок, любой другой статус не из 2xx или не-JSON → `error(503, 'catalog-unavailable')`. `getCatalogRefs` дополнительно требует, чтобы `categories`, `platforms`, `regions` были массивами, иначе 503.
- `API_ORIGIN` — закрытая переменная в `src/env.ts`, по умолчанию `http://127.0.0.1:8000`, читается из `$app/env/private` (синтаксис `defineEnvVars`: https://svelte.dev/docs/kit/environment-variables).
- Данные `[lang=lang]/+layout.server.ts`: `{ refs: CatalogRefs }`.
- `Icon.svelte`: свойство `name: string` → `<svg aria-hidden="true"><use href="#i-{name}" /></svg>`.

- [ ] **Step 1: Написать падающие тесты логики** `web/src/lib/server/api.test.ts`:

```ts
import { afterEach, expect, test, vi } from 'vitest';
import { apiGet, getCatalogRefs } from './api';

vi.mock('$app/env/private', () => ({ API_ORIGIN: 'http://api.test' }));

const json = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });
afterEach(() => vi.useRealTimers());

test('sends a plain GET without cookies', async () => {
	const fetchFn = vi.fn(json({ ok: true }));
	await apiGet('/api/health', fetchFn as unknown as typeof fetch);
	const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit | undefined];
	expect(url).toBe('http://api.test/api/health');
	expect(init?.method ?? 'GET').toBe('GET');
	expect(init?.credentials ?? 'omit').toBe('omit');
	expect(new Headers(init?.headers).has('cookie')).toBe(false);
});

test('an unreachable or broken API is a 503', async () => {
	const down = async () => { throw new TypeError('fetch failed'); };
	await expect(apiGet('/api/catalog', down as typeof fetch)).rejects.toMatchObject({ status: 503 });
	await expect(apiGet('/api/catalog', json({}, 500) as typeof fetch)).rejects.toMatchObject({ status: 503 });
	const html = async () => new Response('<html>', { status: 200 });
	await expect(apiGet('/api/catalog', html as typeof fetch)).rejects.toMatchObject({ status: 503 });
	await expect(getCatalogRefs(json({ categories: [], platforms: null, regions: [] }) as typeof fetch)).rejects.toMatchObject({ status: 503 });
});

test('a missing resource is a 404', async () => {
	await expect(apiGet('/api/products/nope', json({ detail: 'x' }, 404) as typeof fetch)).rejects.toMatchObject({ status: 404 });
});

test('a hanging API is cut off after 5 seconds', async () => {
	vi.useFakeTimers();
	const hang = (_url: string, init?: RequestInit) =>
		new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
	const pending = expect(apiGet('/api/catalog', hang as typeof fetch)).rejects.toMatchObject({ status: 503 });
	await vi.advanceTimersByTimeAsync(5000);
	await pending;
});
```

- [ ] **Step 2: Написать падающие сквозные тесты** `web/tests/shell.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

const cases = [
	{ lang: 'ru', home: 'Главная', furniture: 'Мебель' },
	{ lang: 'uz', home: 'Bosh sahifa', furniture: 'Mebel' },
	{ lang: 'en', home: 'Home', furniture: 'Furniture' }
];

for (const { lang, home, furniture } of cases) {
	test(`server html has the translated shell: ${lang}`, async ({ request }) => {
		const html = await (await request.get(`/${lang}`)).text();
		expect(html).toContain(home);
		expect(html).toContain(furniture);
		expect(html).toContain(`href="/${lang}/category/mebel"`);
		expect(html.match(/<symbol /g)).toHaveLength(29);
		expect(html).not.toMatch(/data-i18n/);
	});
}

test('header marks home as active and links the logo to the language root', async ({ page }) => {
	await page.goto('/uz');
	await expect(page.locator('#topnav-cats .topnav__link.is-active')).toHaveText('Bosh sahifa');
	await expect(page.locator('#topnav-cats .topnav__link')).toHaveCount(4);
	await expect(page.locator('.topnav__logo')).toHaveAttribute('href', '/uz');
	await expect(page.locator('footer.footer .footer__col')).toHaveCount(3);
});

test('bottom bar exists only on phones and has five tabs', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru');
	await expect(page.locator('#rail')).toBeVisible();
	await expect(page.locator('#rail .rail__link')).toHaveCount(5);
	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(page.locator('#rail')).toBeHidden();
});
```

- [ ] **Step 3: Убедиться, что падают**

Run: `npm --prefix web run test:unit; npm --prefix web run test:e2e`
Expected: FAIL — нет модуля `./api`; в HTML нет «Главная».

- [ ] **Step 4: Реализовать.**
  - `env.ts`, `types.ts`, `server/api.ts`, `[lang=lang]/+layout.server.ts` — по блоку Interfaces.
  - `IconSprite.svelte` — спрайт из `frontend/index.html`, строки 38–181, без изменений (29 элементов `<symbol>`).
  - `TopNav.svelte` — разметка из `frontend/index.html`, строки 184–268. Логотип и пункт «Главная» — ссылки на `/{lang}`; категории — `a.topnav__link` с `href="/{lang}/category/{id}"` и текстом `tr(label)` (у старой витрины это кнопки; ссылки нужны поисковикам). `is-active` у «Главной», когда адрес равен `/{lang}`, у категории — когда адрес начинается с её ссылки. В `#auth-actions` — гостевая кнопка из `renderAuthUI` (`app.js`, строки 254–267): `button.topnav__btn[data-auth="login"]` со значком `user`, `title` и `aria-label` из `nav.account`; без неё блок действий в шапке уже, и сверка в задаче 10 не сойдётся. Форма поиска, кнопки избранного и сравнения, кнопка входа, кнопка региона и кнопка темы — та же разметка без поведения: его добавляют задача 9 и следующие этапы. Счётчики скрыты.
  - `Rail.svelte` — пять пунктов из `renderNav` (`app.js`, строки 456–481): «Главная» — ссылка `a.rail__link` на `/{lang}`, остальные — `button.rail__link` с теми же `data-*`; счётчики скрыты.
  - `Footer.svelte` — `frontend/index.html`, строки 549–597.
  - `[lang=lang]/+layout.svelte` — порядок как в старой странице: `<IconSprite />`, `<TopNav />`, `div.shell` с `<Rail />` и `main.content`, внутри которого содержимое страницы и затем `<Footer />`.
  - `+error.svelte` — блок `.boot-error` из `frontend/index.html`, строки 1047–1053: тексты `boot.error`, `boot.hint`, кнопка `boot.retry` перезагружает страницу; в `<code>` — статус и сообщение ошибки.

- [ ] **Step 5: Проверить ссылки вместо кнопок.** В браузере при ширине 1280 сравнить `a.topnav__link` новой витрины и `button.topnav__link` старой (`http://127.0.0.1:8000/`): шрифт, цвет, отступы, высота, отсутствие подчёркивания. При расхождении добавить выравнивающее правило в `web/src/app.css`. То же для `a.rail__link` на ширине 375.

- [ ] **Step 6: Убедиться, что проходят**

Run: `npm --prefix web run test:unit && npm --prefix web run test:e2e && npm --prefix web run check`
Expected: PASS — 15 тестов логики, 12 сквозных; 0 ошибок типов.

- [ ] **Step 7: Проверить страницу ошибки вручную.** Запустить `npm run dev:web` без FastAPI, открыть `http://localhost:5173/uz`: статус 503, текст `boot.error` по-узбекски, кнопка повтора.

- [ ] **Step 8: Commit**

```bash
git add web
git commit -m "Render the storefront shell from catalogue references"
```

---

### Task 9: Тема, регион, cookie-баннер и тосты

**Files:**
- Create: `web/src/lib/storage.ts`, `web/src/lib/state/theme.svelte.ts`, `region.svelte.ts`, `toast.svelte.ts`, `web/src/lib/components/ThemeToggle.svelte`, `RegionSelect.svelte`, `CookieBanner.svelte`, `Toast.svelte`
- Modify: `web/src/lib/components/TopNav.svelte`, `Footer.svelte`, `web/src/routes/[lang=lang]/+layout.svelte`
- Test: `web/src/lib/storage.test.ts`, `web/src/lib/state/theme.test.ts`, `web/src/lib/state/toast.test.ts`, `web/tests/prefs.spec.ts`

**Interfaces:**
- Consumes: `CatalogRefs`, `useI18n()`.
- Produces:

```ts
// #lib/storage
type Reader = Pick<Storage, 'getItem'>;
export function readStored<T>(keys: string[], fallback: T, storage?: Reader): T; // первый ключ с годным JSON, не равным null
export function writeStored(key: string, value: unknown, storage?: Pick<Storage, 'setItem'>): void; // ошибки записи глотает
// #lib/state/theme.svelte
export type ThemeChoice = 'light' | 'dark' | null;
export const THEME_COLORS: { light: '#edefee'; dark: '#0f1110' };
export function readThemeChoice(storage?: Reader): ThemeChoice;
export const theme: { readonly choice: ThemeChoice; readonly effective: 'light' | 'dark'; toggle(): void };
// #lib/state/region.svelte
export const region: { readonly id: string; set(id: string): void }; // ключ arzonol:region, запасной bozor:region, по умолчанию 'tashkent'
// #lib/state/toast.svelte
export function toastDuration(message: string, error: boolean): number;
export const toasts: { readonly message: string; readonly open: boolean };
export function toast(message: string, options?: { error?: boolean }): void;
export function holdToast(reason: string, on: boolean): void;
```

- Модули состояния импортируются и на сервере, поэтому при импорте не трогают `window`, `localStorage`, `matchMedia`: сохранённые значения читаются после монтирования в браузере, а на сервере состояние остаётся значением по умолчанию и не изменяется (иначе оно утечёт между запросами разных людей).

- [ ] **Step 1: Написать падающие тесты логики.**

`web/src/lib/storage.test.ts`:

```ts
import { expect, test } from 'vitest';
import { readStored, writeStored } from './storage';

const fake = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });

test('reads the first usable key', () => {
	expect(readStored(['a', 'b'], 'fb', fake({ a: '"x"', b: '"y"' }))).toBe('x');
	expect(readStored(['a', 'b'], 'fb', fake({ b: '"y"' }))).toBe('y');
	expect(readStored(['a', 'b'], 'fb', fake({ a: 'null', b: '"y"' }))).toBe('y');
	expect(readStored(['a'], ['d'], fake({}))).toEqual(['d']);
});

test('corrupt values and a blocked storage fall back', () => {
	expect(readStored(['a', 'b'], 'fb', fake({ a: '{bad', b: '"y"' }))).toBe('y');
	expect(readStored(['a'], 'fb', fake({ a: '{bad' }))).toBe('fb');
	const blocked = { getItem: () => { throw new DOMException('denied', 'SecurityError'); } };
	expect(readStored(['a'], 'fb', blocked)).toBe('fb');
	expect(() => writeStored('a', 1, { setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } })).not.toThrow();
});
```

`web/src/lib/state/theme.test.ts`:

```ts
import { expect, test } from 'vitest';
import { readThemeChoice } from './theme.svelte';

const fake = (data: Record<string, string>) => ({ getItem: (key: string) => data[key] ?? null });

test('explicit choice wins; of the old keys only dark is trusted', () => {
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '"dark"' }))).toBe('dark');
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '"light"', 'arzonol:theme': '"dark"' }))).toBe('light');
	expect(readThemeChoice(fake({ 'arzonol:theme': '"dark"' }))).toBe('dark');
	expect(readThemeChoice(fake({ 'arzonol:theme': '"light"' }))).toBeNull();
	expect(readThemeChoice(fake({ 'bozor:theme': '"dark"' }))).toBe('dark');
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '42' }))).toBeNull();
	expect(readThemeChoice(fake({ 'arzonol:theme-choice': '{bad' }))).toBeNull();
	expect(readThemeChoice(fake({}))).toBeNull();
});
```

`web/src/lib/state/toast.test.ts`:

```ts
import { expect, test } from 'vitest';
import { toastDuration } from './toast.svelte';

test('at least 2.2 s, 60 ms per character, errors stay 5 s', () => {
	expect(toastDuration('ok', false)).toBe(2200);
	expect(toastDuration('x'.repeat(100), false)).toBe(6000);
	expect(toastDuration('x', true)).toBe(5000);
});
```

- [ ] **Step 2: Написать падающие сквозные тесты** `web/tests/prefs.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('theme follows the system, toggles, and survives a reload', async ({ browser }) => {
	const context = await browser.newContext({ colorScheme: 'dark' });
	const page = await context.newPage();
	await page.goto('/ru');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await page.click('#theme-toggle');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:theme-choice'))).toBe('"light"');
	expect(await page.locator('meta[name="theme-color"]').evaluateAll((metas) => metas.map((m) => m.getAttribute('content'))))
		.toEqual(['#edefee', '#edefee']);
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await context.close();
});

test('saved dark theme is applied before the page is drawn', async ({ browser }) => {
	const context = await browser.newContext({ colorScheme: 'light' });
	await context.addInitScript(() => localStorage.setItem('arzonol:theme-choice', '"dark"'));
	const page = await context.newPage();
	await page.goto('/ru', { waitUntil: 'domcontentloaded' });
	expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
	await context.close();
});

test('region is chosen, announced and remembered', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	await page.goto('/ru');
	await expect(page.locator('#region-current-label')).toHaveText('Ташкент');
	await expect(page.locator('#region-dropdown')).toBeHidden();
	await page.click('#region-btn');
	await expect(page.locator('#region-dropdown .region-opt')).toHaveCount(6);
	await page.click('.region-opt[data-region="samarkand"]');
	await expect(page.locator('#region-current-label')).toHaveText('Самарканд');
	await expect(page.locator('#region-dropdown')).toBeHidden();
	await expect(page.locator('#toast.is-open')).toHaveText('Доставка в Самарканд');
	expect(await page.evaluate(() => localStorage.getItem('arzonol:region'))).toBe('"samarkand"');
	await page.reload();
	await expect(page.locator('#region-current-label')).toHaveText('Самарканд');
	await page.click('#region-btn');
	await expect(page.locator('#region-dropdown')).toBeVisible();
	await page.locator('main.content').click({ position: { x: 5, y: 5 } });
	await expect(page.locator('#region-dropdown')).toBeHidden();
});

test('cookie banner appears once and remembers the answer', async ({ page }) => {
	await page.goto('/ru');
	await expect(page.locator('#cookie')).toBeHidden();
	await expect(page.locator('#cookie')).toBeVisible({ timeout: 3000 });
	await page.click('[data-cookie="reject"]');
	await expect(page.locator('#cookie')).toBeHidden();
	expect(await page.evaluate(() => localStorage.getItem('arzonol:cookies'))).toBe('"reject"');
	await page.reload();
	await page.waitForTimeout(1500);
	await expect(page.locator('#cookie')).toBeHidden();
});

test('placeholder footer links show the demo notice instead of navigating', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	await page.goto('/en');
	await page.locator('footer.footer a[href="#"]').first().click();
	await expect(page.locator('#toast.is-open')).not.toBeEmpty();
	await expect(page).toHaveURL(/\/en$/);
});

test('broken or blocked storage does not break the shell', async ({ browser }) => {
	const errors: string[] = [];
	const corrupt = await browser.newContext();
	await corrupt.addInitScript(() => {
		localStorage.setItem('arzonol:region', '{bad');
		localStorage.setItem('arzonol:theme-choice', '42');
		localStorage.setItem('arzonol:cookies', '{');
	});
	let page = await corrupt.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ru');
	await expect(page.locator('#region-current-label')).toHaveText('Ташкент');
	await corrupt.close();

	const unknown = await browser.newContext();
	await unknown.addInitScript(() => localStorage.setItem('arzonol:region', '"mars"'));
	page = await unknown.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ru');
	await expect(page.locator('#region-current-label')).toHaveText('Ташкент');
	await unknown.close();

	const blocked = await browser.newContext();
	await blocked.addInitScript(() => {
		const deny = () => { throw new DOMException('denied', 'SecurityError'); };
		Storage.prototype.getItem = deny;
		Storage.prototype.setItem = deny;
	});
	page = await blocked.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ru');
	await page.click('#theme-toggle');
	await expect(page.locator('#topnav')).toBeVisible();
	await blocked.close();
	expect(errors).toEqual([]);
});
```

- [ ] **Step 3: Убедиться, что падают**

Run: `npm --prefix web run test:unit; npm --prefix web run test:e2e`
Expected: FAIL — нет модулей `./storage`, `./theme.svelte`, `./toast.svelte`; клик по `#theme-toggle` ничего не меняет.

- [ ] **Step 4: Реализовать,** перенося поведение из `frontend/assets/js/app.js`:
  - `storage.ts` — `store` (строки 26–34) с чтением запасных ключей.
  - `theme.svelte.ts`, `ThemeToggle.svelte` — строки 41–46 и 272–303: явный выбор или системная тема, оба `meta[name="theme-color"]`, смена через `document.startViewTransition`, если он есть.
  - `region.svelte.ts`, `RegionSelect.svelte` — `renderRegionSelector` (429–438), `setRegion` (2452–2458), обработчики (3280–3288): кнопка открывает и закрывает список; выбор сохраняет регион, закрывает список и показывает тост `${t('region.prefix')} ${tr(name)}`; клик вне блока закрывает список. Неизвестный сохранённый регион → первый из `refs.regions`.
  - `toast.svelte.ts`, `Toast.svelte` — строки 2077–2110: `div#toast.toast` с `role="status"` и `aria-live="polite"`, класс `is-open`, пауза таймера при скрытой вкладке, наведении и фокусе, не меньше 400 мс после паузы.
  - `CookieBanner.svelte` — разметка `frontend/index.html`, строки 860–868; поведение — `app.js`, строки 3627–3634 и 3709–3711: появляется через 900 мс, если `arzonol:cookies` пуст; ответ сохраняется, баннер получает класс `is-hiding` и скрывается через 180 мс.
  - Ссылки-заглушки `footer a[href="#"]` и `#cookie a[href="#"]` показывают тост `t('demo.notice')` и не переходят (`app.js`, строки 3600–3602).
  - Подключить `ThemeToggle` и `RegionSelect` в `TopNav`, `CookieBanner` и `Toast` — в макет.

- [ ] **Step 5: Убедиться, что проходят**

Run: `npm --prefix web run test:unit && npm --prefix web run test:e2e && npm --prefix web run check`
Expected: PASS — 19 тестов логики, 18 сквозных; 0 ошибок типов.

- [ ] **Step 6: Commit**

```bash
git add web
git commit -m "Add theme, region, cookie banner and toasts to the shell"
```

---

### Task 10: Сверка со старой витриной, CI и документация

**Files:**
- Create: `web/tests/parity.spec.ts`
- Modify: `.github/workflows/tests.yml` (только задание `test`), `README.md`, `docs/superpowers/specs/2026-12-12-sveltekit-migration-design.md` (отметка о готовности этапа 0)

**Interfaces:**
- Consumes: стенд из задачи 5: старая витрина доступна на `http://127.0.0.1:8100/`, новая — на `http://localhost:4173/{lang}`.

- [ ] **Step 1: Написать сквозной тест сверки** `web/tests/parity.spec.ts`. Одинаковые классы и одинаковые стили должны дать одинаковую картинку; тест это измеряет.

```ts
import { expect, test, type Page } from '@playwright/test';

const OLD = 'http://127.0.0.1:8100/';
const STYLE = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color',
	'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'text-decoration-line', 'border-radius'];
// у шапки и нижней панели сверяем положение, у подвала — только размеры: над ним у старой витрины есть содержимое
const PLACED = ['#topnav', '.topnav__logo', '#topnav-cats .topnav__link >> nth=0', '#topnav-cats .topnav__link >> nth=1',
	'#region-btn', '#theme-toggle', '#lang', '#rail', '#rail .rail__link >> nth=0', '#rail .rail__link >> nth=2'];
const SIZED = ['footer.footer', '.footer__col h3 >> nth=0', '.footer__col a >> nth=0', '.footer__base'];

async function measure(page: Page, selector: string, withPosition: boolean) {
	const el = page.locator(selector);
	if (!(await el.isVisible())) return 'hidden';
	const box = (await el.boundingBox())!;
	const style = await el.evaluate((node, props) => props.map((p) => getComputedStyle(node).getPropertyValue(p)), STYLE);
	const round = (n: number) => Math.round(n);
	return { size: [round(box.width), round(box.height)], at: withPosition ? [round(box.x), round(box.y)] : null, style };
}

for (const lang of ['ru', 'uz', 'en'])
	for (const width of [375, 1280])
		for (const scheme of ['light', 'dark'] as const)
			test(`shell matches the old storefront: ${lang} ${width} ${scheme}`, async ({ browser }) => {
				const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
				await context.addInitScript((l) => {
					localStorage.setItem('arzonol:lang', l);
					localStorage.setItem('arzonol:cookies', '"reject"');
				}, lang);
				const oldPage = await context.newPage();
				await oldPage.goto(OLD);
				await oldPage.waitForSelector('#topnav-cats .topnav__link');
				const newPage = await context.newPage();
				await newPage.goto(`/${lang}`);
				for (const p of [oldPage, newPage]) await p.evaluate(() => document.fonts.ready);
				for (const selector of [...PLACED, ...SIZED]) {
					const placed = PLACED.includes(selector);
					expect(await measure(newPage, selector, placed), selector).toEqual(await measure(oldPage, selector, placed));
				}
				await context.close();
			});
```

- [ ] **Step 2: Запустить и устранить расхождения**

Run: `npm --prefix web run test:e2e -- parity`
Expected: PASS, 12 тестов. Каждое расхождение — либо ошибка разметки компонента (исправить компонент), либо разница «ссылка вместо кнопки» (выравнивающее правило в `web/src/app.css`). Правила в общих файлах стилей не менять.

- [ ] **Step 3: Проверить запреты проекта**

Run: `grep -rn "{@html" web/src; grep -rnE "\\\$lib|\\\$app/stores|\\\$env/" web/src; ls web/svelte.config.js 2>/dev/null; git diff --stat main -- frontend`
Expected: все четыре команды ничего не выводят.

- [ ] **Step 4: Посмотреть глазами.** Запустить `npm run dev` и `npm run dev:web`, открыть рядом `http://127.0.0.1:8000/` и `http://localhost:5173/ru` на ширине 320, 375, 820 и 1280, в светлой и тёмной теме, на трёх языках. Шапка, нижняя панель, подвал, cookie-баннер и тост совпадают; в консоли новой витрины нет ошибок и нарушений CSP. Сделать снимки для отчёта.

- [ ] **Step 5: CI.** В задании `test` файла `.github/workflows/tests.yml` после шага `node --test tests/frontend.test.js` добавить:

```yaml
      - run: npm ci
        working-directory: web
      - run: npm run check
        working-directory: web
      - run: npm run test:unit
        working-directory: web
      - run: npx playwright install --with-deps chromium
        working-directory: web
      - run: npm run test:e2e
        working-directory: web
```

Задание `deploy` не трогать.

- [ ] **Step 6: Документация.** В `README.md` добавить раздел «Новая витрина (SvelteKit)»: папка `web/`, требуется Node 22.17+, команды `npm run dev` + `npm run dev:web` (адрес `http://localhost:5173`), `npm run test:web`, `npm run test:e2e`; пояснение, что до переключения боевой остаётся старая витрина. В проекте переезда, в таблице раздела 7, дописать к строке этапа 0 «— сделано» с датой.

- [ ] **Step 7: Полный прогон**

Run: `npm test && npm run test:e2e`
Expected: 21 тест Python `OK`; 9 тестов Node `pass`; 19 тестов Vitest; 30 сквозных тестов — всё проходит.

- [ ] **Step 8: Commit**

```bash
git add web .github/workflows/tests.yml README.md docs/superpowers
git commit -m "Verify shell parity with the old storefront and run web tests in CI"
```

---

## Готовность этапа

- Гость получает `minPrice` и не получает остальных цен; порядок магазинов и сборка комплекта не выдают самый дешёвый магазин.
- `http://localhost:5173/ru`, `/uz`, `/en` показывают каркас, который автоматическая сверка не отличает от каркаса старой витрины.
- Старая витрина не изменена и работает.
- Ветка `sveltekit-stage-0` не слита и не отправлена: слияние в `main` — решение владельца.
