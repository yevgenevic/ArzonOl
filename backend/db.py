"""Схема и доступ к SQLite.

Картинки товаров остаются файлами на диске, в базе лежит только путь.
144 JPEG в виде BLOB раздули бы базу и замедлили каждый запрос каталога,
не дав ничего взамен — отдавать файлы статикой быстрее и проще.
"""

import re
import sqlite3
from config import DB_PATH

SCHEMA = """
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    name          TEXT    NOT NULL DEFAULT '',
    region        TEXT    NOT NULL DEFAULT 'tashkent',
    lang          TEXT    NOT NULL DEFAULT 'ru',
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT,
    is_admin      INTEGER NOT NULL DEFAULT 0
);

-- Непрозрачный токен вместо JWT: отзывается удалением строки и не требует
-- сторонних библиотек.
CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- Код из письма для нового пароля: один на человека, хранится как пароль — хешем
CREATE TABLE IF NOT EXISTS password_resets (
    user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code_hash  TEXT    NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT    NOT NULL
);

-- Код из письма для регистрации. Имени и пароля здесь нет: они приходят вместе с кодом,
-- и чужая заявка на ту же почту не подменит пароль хозяина
CREATE TABLE IF NOT EXISTS signup_codes (
    email      TEXT    PRIMARY KEY,
    code_hash  TEXT    NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id       TEXT PRIMARY KEY,
    icon     TEXT NOT NULL,
    glyph    TEXT NOT NULL,
    label_ru TEXT NOT NULL, label_uz TEXT NOT NULL, label_en TEXT NOT NULL,
    hint_ru  TEXT NOT NULL, hint_uz  TEXT NOT NULL, hint_en  TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS platforms (
    id               TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    color            TEXT NOT NULL,
    site_url         TEXT NOT NULL DEFAULT '',
    api_key          TEXT NOT NULL DEFAULT '',
    feed_url         TEXT NOT NULL DEFAULT '',
    integration_type TEXT NOT NULL DEFAULT 'api',
    sync_interval    INTEGER NOT NULL DEFAULT 60,
    last_sync_at     TEXT,
    status           TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS regions (
    id       TEXT PRIMARY KEY,
    name_ru  TEXT NOT NULL, name_uz TEXT NOT NULL, name_en TEXT NOT NULL,
    delivery_bonus INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
    id          TEXT PRIMARY KEY,
    category_id TEXT    NOT NULL REFERENCES categories(id),
    brand       TEXT    NOT NULL,
    title_ru    TEXT    NOT NULL, title_uz TEXT NOT NULL, title_en TEXT NOT NULL,
    rating      REAL    NOT NULL DEFAULT 0,
    reviews     INTEGER NOT NULL DEFAULT 0,
    sold        INTEGER NOT NULL DEFAULT 0,
    image       TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_id);

-- Ошибки из браузеров покупателей. Одинаковые (сообщение + место) склеиваются
-- в одну строку со счётчиком; адреса хранятся без параметров запроса
CREATE TABLE IF NOT EXISTS client_errors (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    fingerprint TEXT    NOT NULL UNIQUE,
    message     TEXT    NOT NULL,
    source      TEXT    NOT NULL DEFAULT '',
    stack       TEXT    NOT NULL DEFAULT '',
    page        TEXT    NOT NULL DEFAULT '',
    browser     TEXT    NOT NULL DEFAULT '',
    count       INTEGER NOT NULL DEFAULT 1,
    first_seen  TEXT    NOT NULL DEFAULT (datetime('now')),
    last_seen   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_client_errors_seen ON client_errors(last_seen);

-- Описание и характеристики отдельно от products: они нужны только странице
-- товара, и общий список каталога из-за них не тяжелеет. specs — JSON-массив
-- [{"label": {"ru","uz","en"}, "value": {"ru","uz","en"}}]. Цен здесь нет:
-- данные открыты гостю
CREATE TABLE IF NOT EXISTS product_details (
    product_id     TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
    description_ru TEXT NOT NULL DEFAULT '',
    description_uz TEXT NOT NULL DEFAULT '',
    description_en TEXT NOT NULL DEFAULT '',
    specs          TEXT NOT NULL DEFAULT '[]'
);

-- Миниатюры отдельной таблицей: их число на товар может меняться
CREATE TABLE IF NOT EXISTS product_images (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    path       TEXT    NOT NULL,
    position   INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(product_id);

CREATE TABLE IF NOT EXISTS offers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id  TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    platform_id TEXT    NOT NULL REFERENCES platforms(id),
    price       INTEGER NOT NULL,
    in_stock    INTEGER NOT NULL DEFAULT 1,
    delivery    INTEGER NOT NULL DEFAULT 1,
    url         TEXT    NOT NULL DEFAULT '#',
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_offers_product ON offers(product_id);

-- История минимальной цены по месяцам
CREATE TABLE IF NOT EXISTS price_history (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    period     TEXT    NOT NULL,
    price      INTEGER NOT NULL,
    UNIQUE(product_id, period)
);

-- Отслеживание цены: товар + желаемый порог. Самые ценные данные сервиса —
-- это заявленная готовность платить.
CREATE TABLE IF NOT EXISTS tracked_products (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id   TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    target_price INTEGER,
    contact      TEXT    NOT NULL DEFAULT '',
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, product_id)
);

CREATE TABLE IF NOT EXISTS compare_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, product_id)
);

-- Пишется и для гостей: аналитика спроса не требует регистрации
CREATE TABLE IF NOT EXISTS search_queries (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    query      TEXT    NOT NULL,
    results    INTEGER NOT NULL DEFAULT 0,
    lang       TEXT    NOT NULL DEFAULT 'ru',
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_views (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    product_id TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    price      INTEGER, -- самая низкая цена в тот момент: по ней видно, подешевел ли товар
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Переходы в магазин по нашей ссылке: по ним сверяются выплаты с партнёрами.
-- Без товара — продавцу написали или позвонили со страницы его магазина
CREATE TABLE IF NOT EXISTS outbound_clicks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id  TEXT    REFERENCES products(id) ON DELETE CASCADE,
    platform_id TEXT    NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
    price       INTEGER,
    source      TEXT    NOT NULL DEFAULT '',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_clicks_date ON outbound_clicks(created_at);
CREATE INDEX IF NOT EXISTS idx_clicks_platform ON outbound_clicks(platform_id, created_at);

-- Продавцы без своего сайта: заявка, проверка, контакты. После одобрения у продавца
-- появляется строка в platforms (kind = 'seller'), а его цены лежат в offers, как у магазинов
CREATE TABLE IF NOT EXISTS sellers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    platform_id TEXT    REFERENCES platforms(id),
    name        TEXT    NOT NULL,
    phone       TEXT    NOT NULL,
    telegram    TEXT    NOT NULL DEFAULT '',
    region      TEXT    NOT NULL REFERENCES regions(id),
    address     TEXT    NOT NULL,
    categories  TEXT    NOT NULL DEFAULT '',
    photo_id    TEXT    REFERENCES photos(id),
    status      TEXT    NOT NULL DEFAULT 'pending',  -- pending, approved, rejected, paused
    note        TEXT    NOT NULL DEFAULT '',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    decided_at  TEXT
);

-- Товар, которого нет в каталоге: продавец прислал название и фото, решает администратор
CREATE TABLE IF NOT EXISTS seller_suggestions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id   INTEGER NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
    category_id TEXT    NOT NULL REFERENCES categories(id),
    title       TEXT    NOT NULL,
    price       INTEGER NOT NULL,
    photo_id    TEXT    REFERENCES photos(id),
    status      TEXT    NOT NULL DEFAULT 'pending',  -- pending, approved, rejected
    note        TEXT    NOT NULL DEFAULT '',
    product_id  TEXT    REFERENCES products(id) ON DELETE SET NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    decided_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_suggestions_seller ON seller_suggestions(seller_id);

-- Фото от продавцов. Их мало, и до проверки их видит только администратор, поэтому они
-- в базе, а не в открытой папке. is_public = 1 — фото одобренного товара
CREATE TABLE IF NOT EXISTS photos (
    id         TEXT    PRIMARY KEY,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    mime       TEXT    NOT NULL,
    data       BLOB    NOT NULL,
    is_public  INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_logs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    platform_id   TEXT NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
    status        TEXT NOT NULL,
    items_updated INTEGER NOT NULL DEFAULT 0,
    message       TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sync_logs_platform ON sync_logs(platform_id);
CREATE INDEX IF NOT EXISTS idx_offers_platform ON offers(platform_id);
CREATE INDEX IF NOT EXISTS idx_search_user_date ON search_queries(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_views_user_date ON product_views(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_views_product ON product_views(product_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def get_db():
    """One connection per request; FastAPI caches this dependency per request."""
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()


# Колонки, добавленные после первого выпуска. CREATE TABLE IF NOT EXISTS их
# не создаст в уже существующей базе, поэтому догоняем через ALTER.
MIGRATIONS = [
    ("users", "is_admin", "INTEGER NOT NULL DEFAULT 0"),
    ("platforms", "api_key", "TEXT NOT NULL DEFAULT ''"),
    ("platforms", "feed_url", "TEXT NOT NULL DEFAULT ''"),
    ("platforms", "integration_type", "TEXT NOT NULL DEFAULT 'api'"),
    ("platforms", "sync_interval", "INTEGER NOT NULL DEFAULT 60"),
    ("platforms", "last_sync_at", "TEXT"),
    ("platforms", "status", "TEXT NOT NULL DEFAULT 'active'"),
    # Параметры партнёрской ссылки из договора, например "ref=arzonol&sub={click_id}"
    ("platforms", "affiliate_params", "TEXT NOT NULL DEFAULT ''"),
    # 'shop' — магазин с сайтом, 'seller' — продавец из кабинета
    ("platforms", "kind", "TEXT NOT NULL DEFAULT 'shop'"),
    # Когда продавец поставил цену впервые: с этого дня считаются его просмотры
    ("offers", "created_at", "TEXT NOT NULL DEFAULT ''"),
    # Письма о ценах: NULL — ещё не спрашивали, 1 — присылать, 0 — отказ. Ключ — для ссылки «Не присылать»
    ("product_views", "price", "INTEGER"),
    ("users", "price_letters", "INTEGER"),
    ("users", "price_letter_at", "TEXT"),
    ("users", "letters_key", "TEXT NOT NULL DEFAULT ''"),
    # Что с письмом об этой цене — см. price_letters.py
    ("tracked_products", "letter", "TEXT NOT NULL DEFAULT ''"),
]

# Продавец подтверждает цены сам. Не подтверждал неделю — цене нельзя верить, и её не
# видно нигде: ни в каталоге, ни в комплектах, ни у помощника. Поэтому всё, что
# показывает цены покупателю, читает live_offers, а не offers
SELLER_PRICE_DAYS = 7
VIEWS = f"""
DROP VIEW IF EXISTS live_offers;
CREATE VIEW live_offers AS
    SELECT o.*, p.kind FROM offers o JOIN platforms p ON p.id = o.platform_id
     WHERE p.kind != 'seller'
        OR (p.status = 'active' AND o.updated_at > datetime('now', '-{SELLER_PRICE_DAYS} days'));
"""


def migrate(conn: sqlite3.Connection) -> None:
    for table, column, decl in MIGRATIONS:
        cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}
        if column not in cols:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {decl}")

    # Раньше у перехода всегда был товар. Снять NOT NULL в SQLite можно только новой
    # таблицей; номера сохраняются: по ним сверяются выплаты
    if any(r["name"] == "product_id" and r["notnull"] for r in conn.execute("PRAGMA table_info(outbound_clicks)")):
        create = re.search(r"CREATE TABLE IF NOT EXISTS outbound_clicks \(.*?\n\);", SCHEMA, re.S).group()
        columns = "id, product_id, platform_id, user_id, price, source, created_at"
        if not conn.in_transaction:
            conn.execute("BEGIN")  # всё или ничего: сбой посередине не оставит половину таблицы
        conn.execute(create.replace("outbound_clicks", "clicks_new", 1))
        conn.execute(f"INSERT INTO clicks_new ({columns}) SELECT {columns} FROM outbound_clicks")
        conn.execute("DROP TABLE outbound_clicks")
        conn.execute("ALTER TABLE clicks_new RENAME TO outbound_clicks")
        conn.execute("CREATE INDEX idx_clicks_date ON outbound_clicks(created_at)")
        conn.execute("CREATE INDEX idx_clicks_platform ON outbound_clicks(platform_id, created_at)")

    # The demo images moved into category folders. Only rewrite exact paths from
    # the old demo layout; custom product images keep their existing locations.
    folders = {"f": "furniture", "t": "electronics", "q": "construction"}
    for product in conn.execute("SELECT id, image FROM products").fetchall():
        product_id = product["id"]
        folder = folders.get(product_id[:1])
        if (not folder or len(product_id) != 3 or not product_id[1:].isdigit()
                or not 1 <= int(product_id[1:]) <= 12):
            continue
        old_base = f"/assets/img/products/{product_id}"
        new_base = f"/assets/img/products/{folder}/{product_id}"
        old_paths = {
            f"{old_base}-{number}.jpg": f"{new_base}-{number}.jpg"
            for number in (1, 2, 3)
        }
        if product["image"] == f"{old_base}.jpg":
            conn.execute("UPDATE products SET image=? WHERE id=?", (f"{new_base}.jpg", product_id))
        for image in conn.execute(
            "SELECT id, path FROM product_images WHERE product_id=?", (product_id,)
        ).fetchall():
            new_path = old_paths.get(image["path"])
            if not new_path:
                continue
            duplicate = conn.execute(
                "SELECT 1 FROM product_images WHERE product_id=? AND path=?",
                (product_id, new_path),
            ).fetchone()
            if duplicate:
                conn.execute("DELETE FROM product_images WHERE id=?", (image["id"],))
            else:
                conn.execute("UPDATE product_images SET path=? WHERE id=?", (new_path, image["id"]))


def init_db() -> None:
    conn = connect()
    with conn:
        conn.executescript(SCHEMA)
        migrate(conn)
        conn.executescript(VIEWS)
    conn.close()
