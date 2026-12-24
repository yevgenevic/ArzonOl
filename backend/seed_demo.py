"""Демонстрационные данные: пользователи, отслеживания, поисковые запросы.

Отдельно от seed.py: тот заливает каталог, этот — жизнь вокруг него.
Запускается только на пустой таблице пользователей; существующие данные сохраняет.

Показательный аккаунт для демонстрации:  demo@arzonol.uz / demo1234
"""

import random
from datetime import datetime, timedelta, timezone
from itertools import accumulate

import auth
from config import ROOT
from db import connect, init_db

DEMO_PASSWORD = "demo1234"

USERS = [
    ("demo@arzonol.uz",      "Демо Аккаунт",     "tashkent",  "ru"),
    ("aziza.k@mail.uz",      "Азиза Каримова",   "tashkent",  "ru"),
    ("jasur.t@gmail.com",    "Jasur To'rayev",   "samarkand", "uz"),
    ("nodira.s@mail.ru",     "Нодира Салимова",  "bukhara",   "ru"),
    ("bekzod.r@inbox.uz",    "Bekzod Rahimov",   "fergana",   "uz"),
    ("dilnoza@umail.uz",     "Дилноза Юсупова",  "tashkent",  "ru"),
    ("sardor.m@gmail.com",   "Sardor Mirzayev",  "namangan",  "uz"),
    ("kamola.a@mail.uz",     "Камола Абдуллаева", "andijan",  "ru"),
    ("otabek@yandex.ru",     "Otabek Nazarov",   "tashkent",  "uz"),
    ("malika.h@mail.uz",     "Малика Хасанова",  "samarkand", "ru"),
    ("timur.v@gmail.com",    "Тимур Валиев",     "tashkent",  "ru"),
    ("shahnoza@inbox.uz",    "Shahnoza Qodirova", "bukhara",  "uz"),
]

# Что реально ищут: частотность неравномерная, как в жизни
QUERIES = [
    ("кондиционер", 14), ("холодильник", 11), ("диван", 9), ("ламинат", 8),
    ("стиральная машина", 7), ("цемент", 6), ("телевизор", 6), ("керамогранит", 5),
    ("матрас", 5), ("шкаф", 4), ("краска", 4), ("плитка", 4),
    ("духовой шкаф", 3), ("кухонный гарнитур", 3), ("гипсокартон", 3),
    ("muzlatkich", 3), ("divan", 2), ("konditsioner", 2), ("kir yuvish", 2),
    ("посудомоечная машина", 2), ("обои", 2), ("смеситель", 2), ("кирпич", 2),
    ("робот пылесос", 2), ("утеплитель", 1), ("кофемашина", 1),
    ("refrigerator", 1), ("sofa", 1), ("стол обеденный", 1), ("кресло", 1),
    # Этого в каталоге нет: в админке видно, какие товары просят добавить
    ("люстра", 6), ("бойлер", 5), ("ковёр", 4), ("газовая плита", 3), ("велотренажёр", 2),
]

# Товары, которые чаще всего ставят на отслеживание
POPULAR = ["t01", "t03", "t02", "t04", "f01", "f10", "q01", "t09", "f03", "q02", "t11", "f04"]


# Образцы для вкладки «Ошибки»: текст, страница, браузер, сколько раз, первый и последний раз (часов назад)
SAMPLE_ERRORS = [
    ("Example: Failed to fetch", "/ru/search", "Safari · iOS", 7, 74, 3),
    ("Example: The operation was aborted", "/uz/category/mebel", "Chrome · Android", 4, 52, 20),
    ("Example: Script error", "/ru/compare", "Chrome · Windows", 2, 49, 47),
]


# Продавец-образец: товар, цена, в наличии, доставка, сколько дней назад подтвердил, просмотров добавить, обращений
SAMPLE_PHONE = "+998000000000"  # такого номера быть не может: на витрине вместо звонка — пояснение
SAMPLE_OFFERS = [
    ("q02", 66000, 1, 1, 0.1, 6, 7), ("q04", 139000, 1, 1, 0.1, 22, 5), ("q05", 64000, 1, 0, 6.2, 14, 2),
    ("q06", 27000, 1, 0, 6.2, 9, 2), ("q12", 82000, 1, 0, 0.1, 8, 1), ("q07", 205000, 0, 0, 1.2, 4, 0),
]


def sample_sellers(conn, ids: list[int]) -> None:
    """Для показа кабинета: одобренный продавец у показательного аккаунта, заявка и товар на проверке."""
    def ago(days: float) -> str:
        return (now() - timedelta(days=days)).strftime("%Y-%m-%d %H:%M:%S")

    conn.execute("INSERT INTO platforms (id, name, color, kind) VALUES ('seller-1', 'Namuna Qurilish', '#1550e6', 'seller')")
    seller = conn.execute(
        """INSERT INTO sellers (user_id, platform_id, name, phone, region, address, categories, status, created_at, decided_at)
           VALUES (?, 'seller-1', 'Namuna Qurilish', ?, 'tashkent', 'Строительный рынок, ряд 5, место 12', 'qurilish', 'approved', ?, ?)""",
        (ids[0], SAMPLE_PHONE, ago(46), ago(45))).lastrowid
    conn.execute(
        """INSERT INTO sellers (user_id, name, phone, region, address, categories, created_at)
           VALUES (?, 'Namuna Mebel', ?, 'samarkand', 'Мебельный ряд, павильон 8', 'mebel', ?)""", (ids[9], SAMPLE_PHONE, ago(0.2)))
    for pid, price, stock, delivery, checked, views, contacts in SAMPLE_OFFERS:
        conn.execute(
            """INSERT INTO offers (product_id, platform_id, price, in_stock, delivery, url, updated_at, created_at)
               VALUES (?, 'seller-1', ?, ?, ?, '', ?, ?)""", (pid, price, stock, delivery, ago(checked), ago(44)))
        for _ in range(views):
            conn.execute("INSERT INTO product_views (user_id, product_id, created_at) VALUES (?,?,?)",
                         (random.choice(ids[1:]), pid, ago(random.uniform(0.2, 29))))
        for _ in range(contacts):
            conn.execute("INSERT INTO outbound_clicks (product_id, platform_id, user_id, price, source, created_at) VALUES (?,'seller-1',?,?,?,?)",
                         (pid, random.choice(ids[1:6]), price, random.choice(["page", "sheet", "call"]), ago(random.uniform(0.2, 29))))
    for n, days in enumerate((1.3, 4.4, 9.2)):  # написали со страницы магазина, а не товара
        conn.execute("INSERT INTO outbound_clicks (platform_id, user_id, source, created_at) VALUES ('seller-1',?,'shop',?)", (ids[1 + n], ago(days)))
    photo = (ROOT / "frontend/assets/img/products/construction/q05.jpg").read_bytes()
    conn.execute("INSERT INTO photos (id, user_id, mime, data) VALUES ('sample', ?, 'image/jpeg', ?)", (ids[0], photo))
    conn.execute(
        """INSERT INTO seller_suggestions (seller_id, category_id, title, price, photo_id, created_at)
           VALUES (?, 'qurilish', 'Гипсокартон обычный 9.5 мм, лист', 52000, 'sample', ?)""", (seller, ago(0.5)))


def now() -> datetime:
    """Сейчас, UTC. Снимок для демо (demo_snapshot.py) подставляет сюда постоянный день."""
    return datetime.now(timezone.utc)


def rand_past(days_max: int) -> str:
    d = now() - timedelta(days=random.randint(0, days_max),
                          hours=random.randint(0, 23),
                          minutes=random.randint(0, 59))
    return d.strftime("%Y-%m-%d %H:%M:%S")


# Когда люди заходят: днём ровно, вечером больше всего, ночью почти никого
HOURS = [1, 1, 0, 0, 0, 0, 1, 2, 4, 6, 8, 9, 9, 8, 7, 7, 8, 9, 11, 14, 16, 15, 10, 4]


# Год посещений: каждый месяц примерно на четверть больше прошлого
YEAR = 360
GROWTH = list(accumulate(0.9925 ** day for day in range(YEAR)))


def rand_visit() -> str:
    """Время посещения в UTC за последний год: чем ближе к сегодня, тем чаще, в выходные больше."""
    moment_now = now()
    while True:
        day = random.choices(range(YEAR), cum_weights=GROWTH)[0]
        local = (moment_now + timedelta(hours=5) - timedelta(days=day)).replace(
            hour=random.choices(range(24), HOURS)[0], minute=random.randint(0, 59), second=random.randint(0, 59))
        if local.weekday() < 5 and random.random() < 0.25:
            continue
        moment = local - timedelta(hours=5)
        if moment <= moment_now:
            return moment.strftime("%Y-%m-%d %H:%M:%S")


def found_products(conn, query: str) -> int:
    """Сколько товаров каталога подходит запросу: по началу первого слова."""
    stem = query.split()[0][:6].lower()
    return sum(stem in " ".join(row).lower() for row in conn.execute("SELECT title_ru, title_uz, title_en FROM products"))


def best_price(conn, product_id: int) -> int | None:
    row = conn.execute(
        "SELECT MIN(price) p FROM offers WHERE product_id = ? AND in_stock = 1",
        (product_id,),
    ).fetchone()
    return row["p"] if row else None


def seed_demo() -> None:
    random.seed(2026)          # воспроизводимо: одинаковые данные при каждом запуске
    init_db()
    conn = connect()

    if not conn.execute("SELECT COUNT(*) c FROM products").fetchone()["c"]:
        raise SystemExit("Сначала заполните каталог: python seed.py")

    if conn.execute("SELECT 1 FROM users LIMIT 1").fetchone():
        conn.close()
        print("Users already exist; demo users were not recreated.")
        return

    with conn:
        pwd = auth.hash_password(DEMO_PASSWORD)
        ids = []
        for i, (email, name, region, lang) in enumerate(USERS):
            cur = conn.execute(
                """INSERT INTO users (email, password_hash, name, region, lang, created_at, last_login_at)
                   VALUES (?,?,?,?,?,?,?)""",
                (email, pwd, name, region, lang, rand_past(60), rand_past(7)),
            )
            ids.append(cur.lastrowid)

        # Первый аккаунт — администратор: только он видит /admin
        conn.execute("UPDATE users SET is_admin = 1 WHERE id = ?", (ids[0],))

        products = [r["id"] for r in conn.execute("SELECT id FROM products")]

        # Отслеживания: показательный аккаунт получает больше всех
        for uid in ids[:9]:  # не все доходят до отслеживания
            n = 8 if uid == ids[0] else random.randint(4, 8)
            for pid in random.sample(POPULAR + random.sample(products, 6), n):
                bp = best_price(conn, pid)
                if bp is None:
                    continue
                # Цель ниже текущей на 5–20%: человек ждёт скидку.
                # У части записей цели нет — просто следят.
                target = int(bp * random.uniform(0.80, 0.95) / 1000) * 1000 \
                    if uid not in ids[7:9] and random.random() < 0.8 else None
                conn.execute(
                    """INSERT OR IGNORE INTO tracked_products
                       (user_id, product_id, target_price, contact, created_at)
                       VALUES (?,?,?,?,?)""",
                    (uid, pid, target, "", rand_visit()),
                )

        for uid in random.sample(ids, 6):
            for pid in random.sample(products, random.randint(2, 4)):
                conn.execute(
                    "INSERT OR IGNORE INTO compare_items (user_id, product_id, created_at) VALUES (?,?,?)",
                    (uid, pid, rand_past(20)),
                )

        # Часть запросов от гостей (user_id = NULL) — так и в жизни
        for query, times in QUERIES:
            found = found_products(conn, query)
            for _ in range(round(times * 4.6)):
                uid = random.choice(ids) if random.random() < 0.45 else None
                lang = "uz" if any(c in query for c in "qxo'") and " " not in query else "ru"
                conn.execute(
                    "INSERT INTO search_queries (user_id, query, results, lang, created_at) VALUES (?,?,?,?,?)",
                    (uid, query, found, lang, rand_visit()),
                )

        # За год; на последний месяц приходится примерно пятая часть
        for _ in range(1950):
            uid = random.choice(ids) if random.random() < 0.4 else None
            pid = random.choice(POPULAR if random.random() < 0.6 else products)
            conn.execute(
                "INSERT INTO product_views (user_id, product_id, created_at) VALUES (?,?,?)",
                (uid, pid, rand_visit()),
            )

        # Переходы в магазины: чаще туда, где дешевле
        for _ in range(300):
            uid = random.choice(ids[:5]) if random.random() < 0.4 else None
            pid = random.choice(POPULAR)
            offers = conn.execute(
                "SELECT platform_id, price FROM offers WHERE product_id = ? AND in_stock = 1 ORDER BY price", (pid,)).fetchall()
            if not offers:
                continue
            offer = offers[0] if random.random() < 0.6 else random.choice(offers)
            conn.execute(
                "INSERT INTO outbound_clicks (product_id, platform_id, user_id, price, source, created_at) VALUES (?,?,?,?,?,?)",
                (pid, offer["platform_id"], uid, offer["price"], random.choice(["sheet", "page", "buy", "compare"]), rand_visit()),
            )

        # Вкладки «Магазины» и «Ошибки» в админке: без строк их не показать
        def ago(hours: int) -> str:
            return (now() - timedelta(hours=hours)).strftime("%Y-%m-%d %H:%M:%S")

        for shop, hours in (("uzum", 2), ("olcha", 2), ("asaxiy", 2), ("texnomart", 27), ("mediapark", 51)):
            conn.execute(
                "INSERT INTO sync_logs (platform_id, status, items_updated, message, created_at) VALUES (?, 'demo', 0, ?, ?)",
                (shop, "Демо-запуск: цены не обновлялись, внешний запрос не выполнялся", ago(hours)))
        for n, (message, page, browser, count, first, last) in enumerate(SAMPLE_ERRORS):
            conn.execute(
                """INSERT INTO client_errors (fingerprint, message, source, stack, page, browser, count, first_seen, last_seen)
                   VALUES (?,?,?,?,?,?,?,?,?)""",
                (f"sample-{n}", message, "/_app/example.js", "at example (/_app/example.js:1:1)", page, browser, count, ago(first), ago(last)))

        sample_sellers(conn, ids)  # последним: случайные числа выше остаются прежними

    counts = {t: conn.execute(f"SELECT COUNT(*) c FROM {t}").fetchone()["c"]
              for t in ("users", "tracked_products", "compare_items",
                        "search_queries", "product_views", "outbound_clicks")}
    with_target = conn.execute(
        "SELECT COUNT(*) c FROM tracked_products WHERE target_price IS NOT NULL").fetchone()["c"]
    conn.close()

    print("demo data seeded")
    for t, n in counts.items():
        print(f"  {t:<18} {n}")
    print(f"  {'with target price':<18} {with_target}")
    print(f"\n  login: demo@arzonol.uz / {DEMO_PASSWORD}")


if __name__ == "__main__":
    seed_demo()
