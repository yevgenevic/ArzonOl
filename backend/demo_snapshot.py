"""Снимок каталога для демо без сервера (Vercel, API_ORIGIN=demo).

    python3 backend/demo_snapshot.py

Заливает демо-каталог во временную базу и складывает ответы API в
web/src/lib/server/demo/. Закрытые цены лежат отдельно (offers.json): гостевая
страница их не читает. Рабочая база не затрагивается. Свежесть снимка проверяет
tests/test_api.py.
"""
import contextlib
from datetime import datetime, timedelta, timezone
import io
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "web/src/lib/server/demo"
# Ответы подбора комплекта: по ним сверяется его копия в web/src/lib/server/demo/kits.ts
KIT_CASES = ROOT / "tests/fixtures/kits.json"
LANGS = ("ru", "uz", "en")
SAMPLE_PHOTO = "/assets/img/products/construction/q05.jpg"
DEMAND_NOW = datetime(2026, 12, 20, 18, 59, tzinfo=timezone.utc)  # 23:59 в Ташкенте: день полный

KIT_QUERIES = [
    ("Техника для кухни", 15_000_000), ("Мебель для спальни", 15_000_000), ("Гостиная", 16_000_000),
    ("техника для кухни", 5_000_000), ("кухня", 30_000_000), ("кухня", 1_000_000), ("ремонт кухни", 3_000_000),
    ("ремонт", 2_000_000), ("отделка спальни", 5_000_000), ("ванная", 6_000_000), ("прихожая", 8_000_000),
    ("офис", 10_000_000), ("зал", 20_000_000), ("диван", 12_000_000), ("диваны", 9_000_000), ("диван и телевизор", 20_000_000),
    ("телевизор Samsung", 15_000_000), ("Bosch", 10_000_000), ("плита", 9_000_000), ("плитка", 1_000_000),
    ("холодильник", 5_000_000), ("холодильник", 20_000_000), ("стиральная машина", 7_000_000), ("обеденный стол", 6_000_000),
    ("цемент и гипсокартон", 500_000), ("всё для ванной", None), ("мебель", None), ("техника", 40_000_000), ("ёлка", 5_000_000),
    ("космический корабль", 15_000_000), ("oshxona texnikasi", 15_000_000), ("yotoqxona uchun mebel", 15_000_000),
    ("mehmonxona", 16_000_000), ("divan", 12_000_000), ("ta’mir", 3_000_000), ("muzlatkich", 20_000_000), ("xrom joʻmrak", 2_000_000),
    ("kitchen appliances", 15_000_000), ("bedroom furniture", 15_000_000), ("living room", 16_000_000),
    ("sofa", 12_000_000), ("washing machine", 9_000_000), ("bathroom renovation", 4_000_000), ("office", 6_000_000),
    ("варочная панель духовой посудомоечная микроволновая кофемашина", 15_000_000),
    ("ламинат обои краска гипсокартон утеплитель", 8_000_000), ("диван тумба телевизор стеллаж комод", 12_000_000),
    ("??", 15_000_000),
]


def build(db) -> dict[str, object]:
    """Содержимое файлов снимка по уже залитой базе."""
    import ai
    import catalog_routes as catalog
    import kits

    def no_model(*args, **kwargs):
        raise RuntimeError("Снимок пишется без модели")

    ai.ask = no_model  # иначе разбор каждого товара ждал бы отказа из сети
    closed = catalog.load_products(db, unlocked=True)
    ids = [p["id"] for p in closed]
    items = kits.load_items(db)
    files = {
        "catalog": {**catalog.catalog(db), "demo": True},
        "products": {"unlocked": False, "products": catalog.load_products(db, unlocked=False)},
        "details": {pid: catalog.product_details(pid, db) for pid in ids},
        "showcase": catalog.showcase(db),
        "offers": {p["id"]: {"offers": p["offers"], "history": p["history"]} for p in closed},
        # Советник по цене модели не требует, а разбор товара без ключа отвечает заготовкой
        "ai": {
            "advisor": {lang: {pid: ai.generate_price_advice(db, pid, lang) for pid in ids} for lang in LANGS},
            "reviews": {lang: {pid: ai.generate_reviews_summary(db, pid, lang) for pid in ids} for lang in LANGS},
        },
        "kits": [{"query": q, "budget": b, "ids": [it["id"] for it in kits.pick_kit(items, q, b)]} for q, b in KIT_QUERIES],
    }
    files.update(panel(db))
    return files


def panel(db) -> dict[str, object]:
    """Ответы админки и кабинета продавца для демо: только для просмотра. День постоянный, к сегодняшнему время двигает panel.ts."""
    import admin_routes
    import error_routes
    import seller_routes

    today = (DEMAND_NOW + timedelta(hours=5)).date()
    shops = [r["id"] for r in db.execute("SELECT id FROM sellers WHERE status = 'approved'")]
    return {
        # Страница магазина для гостя и для вошедшего
        "shops": {str(n): {"guest": seller_routes.shop(n, None, db), "member": seller_routes.shop(n, True, db)} for n in shops},
        "seller": seller_routes.cabinet(db, db.execute("SELECT * FROM sellers WHERE status = 'approved'").fetchone()),
        "demand": {str(days): admin_routes.demand_report(db, days, today) for days in admin_routes.PERIODS},
        "panel": {"now": DEMAND_NOW.strftime("%Y-%m-%d %H:%M:%S"),
                  "integrations": admin_routes.admin_integrations(None, db),
                  "sellers": seller_routes.admin_sellers(None, db),
                  "errors": error_routes.list_errors(None, db)["errors"]},
    }


def stop_clock(conn):
    """Время внутри SQL — тоже DEMAND_NOW: иначе снимок менялся бы каждый день, а цены продавца-образца скрылись бы через неделю."""
    clock, moment = sqlite3.connect(":memory:"), DEMAND_NOW.strftime("%Y-%m-%d %H:%M:%S")
    for name in ("datetime", "date", "julianday"):
        def fixed(*args, name=name):
            return clock.execute(f"SELECT {name}({','.join('?' * len(args))})", [moment if a == "now" else a for a in args]).fetchone()[0]
        conn.create_function(name, -1, fixed)
    return conn


def path_of(name: str) -> Path:
    return KIT_CASES if name == "kits" else TARGET / f"{name}.json"


def text_of(data: object) -> str:
    # Сервера с фото в демо нет: у образца — та же картинка с витрины
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("/api/photos/sample", SAMPLE_PHOTO)


def snapshot() -> dict[str, str]:
    """Тексты файлов снимка: своя временная база и никакой модели."""
    with tempfile.TemporaryDirectory(prefix="arzonol-snapshot-") as tmp:
        os.environ.update(ARZONOL_LOAD_ENV="0", ARZONOL_DB_PATH=str(Path(tmp) / "demo.db"), OPENROUTER_API_KEY="")
        sys.path.insert(0, str(Path(__file__).parent))
        import db as database
        import seed
        import seed_demo
        seed.seed()
        # Сначала покупатели и продавец-образец: его цены видны и на витрине
        seed_demo.now = lambda: DEMAND_NOW
        with contextlib.redirect_stdout(io.StringIO()):
            seed_demo.seed_demo()
        conn = stop_clock(database.connect())
        try:
            return {name: text_of(data) for name, data in build(conn).items()}
        finally:
            conn.close()


if __name__ == "__main__":
    KIT_CASES.parent.mkdir(exist_ok=True)
    for name, text in snapshot().items():
        path_of(name).write_text(text, encoding="utf-8")
        print(path_of(name).relative_to(ROOT), len(text))
