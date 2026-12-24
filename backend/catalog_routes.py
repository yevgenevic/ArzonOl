"""catalog routes for the demo application."""
from datetime import date, datetime, timedelta, timezone
import json
from fastapi import APIRouter, Depends
import kits
import mailer
from config import DEMO
from db import get_db
from dependencies import current_user, ensure_product

router = APIRouter()

def localized(row, field: str) -> dict:
    return {lang: row[f"{field}_{lang}"] for lang in ("ru", "uz", "en")}


@router.get("/api/catalog")
def catalog(db=Depends(get_db)):
    """Справочники одним запросом — их немного, дробить незачем."""
    cats = [
        {"id": r["id"], "icon": r["icon"], "glyph": r["glyph"],
         "label": localized(r, "label"), "hint": localized(r, "hint")}
        for r in db.execute("SELECT * FROM categories ORDER BY position")
    ]
    # Продавцы — в том же списке ради названия у цены; kind отличает их от магазинов
    platforms = [
        {"id": r["id"], "name": r["name"], "color": r["color"], "site_url": r["site_url"],
         **({"kind": "seller"} if r["kind"] == "seller" else {})}
        for r in db.execute("SELECT * FROM platforms WHERE kind != 'seller' OR status = 'active' ORDER BY kind DESC, rowid")
    ]
    regions = [
        {"id": r["id"], "name": localized(r, "name"), "offset": r["delivery_bonus"]}
        for r in db.execute("SELECT * FROM regions")
    ]
    # Почта не настроена — витрина не предлагает «Забыли пароль?»: код слать нечем
    mail = {"passwordReset": True} if mailer.enabled() else {}
    return {"demo": DEMO, **mail, "categories": cats, "platforms": platforms, "regions": regions}


def product_payload(row, offers: list[dict], history: list[dict], images: list[str],
                    unlocked: bool, platform_names: dict[str, str]) -> dict:
    """Один товар в том виде, в каком его отдаёт API.

    Гостю открыта только самая низкая цена (minPrice). Сами предложения и
    история в браузер не уезжают, а магазины идут по названию: порядок
    по цене выдал бы, у кого дешевле всего.
    """
    in_stock = [o["price"] for o in offers if o["inStock"]]
    shown = offers if unlocked else sorted(
        offers, key=lambda o: platform_names.get(o["platform"], o["platform"]).casefold())
    return {
        "id": row["id"], "cat": row["category_id"], "brand": row["brand"],
        "title": localized(row, "title"),
        "rating": row["rating"], "reviews": row["reviews"], "sold": row["sold"],
        "image": row["image"], "thumbs": images,
        "minPrice": min(in_stock) if in_stock else None,
        "offersCount": len(offers),
        "availability": [{"platform": o["platform"], "inStock": o["inStock"]} for o in shown],
        "offers": offers if unlocked else [],
        "history": history if unlocked else [],
    }


def up_to_now(history: list[dict], today: date | None = None) -> list[dict]:
    """Демо-история сдвигается так, чтобы кончаться текущим месяцем.

    Месяцы в демо-данных записаны раз и навсегда, и график со временем показывал бы
    давно прошедшие. Настоящую историю (ARZONOL_DEMO=0) не трогаем. Копия для демо
    без сервера — web/src/lib/server/demo/months.ts.
    """
    if not DEMO or not history or any(len(h["date"]) != 7 for h in history):
        return history
    today = today or datetime.now(timezone(timedelta(hours=5))).date()  # Ташкент
    index = lambda period: int(period[:4]) * 12 + int(period[5:]) - 1
    shift = today.year * 12 + today.month - 1 - index(history[-1]["date"])
    if shift <= 0:
        return history
    moved = [index(h["date"]) + shift for h in history]
    return [{**h, "date": f"{m // 12}-{m % 12 + 1:02d}"} for h, m in zip(history, moved)]


def down_to_lowest(history: list[dict], offers: list[dict]) -> list[dict]:
    """График — о самой низкой цене. Продавец поставил дешевле, чем записано за
    текущий месяц, — последняя точка опускается до его цены, иначе график спорил бы
    с ценой рядом. Прошлые месяцы не меняются."""
    prices = [o["price"] for o in offers if o["inStock"]]
    if not history or not prices or min(prices) >= history[-1]["price"]:
        return history
    this_month = datetime.now(timezone(timedelta(hours=5))).strftime("%Y-%m")  # Ташкент
    if not DEMO and not history[-1]["date"].startswith(this_month):
        return history
    return [*history[:-1], {**history[-1], "price": min(prices)}]


def current_products(db, unlocked: bool, product_id: str | None = None) -> list[dict]:
    return [{**p, "history": up_to_now(p["history"])} for p in load_products(db, unlocked, product_id)]


def load_products(db, unlocked: bool, product_id: str | None = None) -> list[dict]:
    """Товары с картинками, предложениями и историей; product_id сужает до одного."""
    where, args = ("WHERE product_id = ?", (product_id,)) if product_id else ("", ())
    rows = db.execute(f"SELECT * FROM products {'WHERE id = ?' if product_id else ''}", args).fetchall()

    images: dict[str, list[str]] = {}
    for r in db.execute(f"SELECT product_id, path FROM product_images {where} ORDER BY position", args):
        images.setdefault(r["product_id"], []).append(r["path"])

    # Контакты уезжают вместе с ценой продавца, то есть только вошедшим
    sellers = {
        r["platform_id"]: {"name": r["name"], "phone": r["phone"], "telegram": r["telegram"], "region": r["region"], "address": r["address"]}
        for r in db.execute("SELECT * FROM sellers WHERE status = 'approved'")
    }
    offers: dict[str, list[dict]] = {}
    for r in db.execute(f"SELECT * FROM live_offers {where} ORDER BY price", args):
        offers.setdefault(r["product_id"], []).append({
            "platform": r["platform_id"], "price": r["price"],
            "inStock": bool(r["in_stock"]), "delivery": r["delivery"], "url": r["url"],
            **({"seller": {**sellers[r["platform_id"]], "updated": r["updated_at"]}} if r["platform_id"] in sellers else {}),
        })

    history: dict[str, list[dict]] = {}
    for r in db.execute(f"SELECT product_id, period, price FROM price_history {where} ORDER BY period", args):
        history.setdefault(r["product_id"], []).append({"date": r["period"], "price": r["price"]})

    names = {r["id"]: r["name"] for r in db.execute("SELECT id, name FROM platforms")}
    return [
        product_payload(row, offers.get(row["id"], []), down_to_lowest(history.get(row["id"], []), offers.get(row["id"], [])),
                        images.get(row["id"], []), unlocked, names)
        for row in rows
    ]


@router.get("/api/products")
def products(user=Depends(current_user), db=Depends(get_db)):
    """Каталог целиком.

    Цены и история отдаются только авторизованным — это и есть тот самый гейт.
    Гостю остаются minPrice и offersCount: самая низкая цена и число строк,
    которые фронтенд размоет. Важно, что остальные цены не уезжают в браузер
    вообще: размытие в CSS обходится инспектором, а отсутствие данных — нет.
    """
    unlocked = user is not None
    return {"unlocked": unlocked, "products": current_products(db, unlocked)}


@router.get("/api/products/{product_id}")
def product(product_id: str, user=Depends(current_user), db=Depends(get_db)):
    """Один товар — в том же виде и с тем же гейтом, что в списке."""
    ensure_product(db, product_id)
    unlocked = user is not None
    return {"unlocked": unlocked, "product": current_products(db, unlocked, product_id)[0]}


@router.get("/api/products/{product_id}/details")
def product_details(product_id: str, db=Depends(get_db)):
    """Описание и характеристики для страницы товара.

    Цен здесь нет, поэтому ответ одинаков для гостя и вошедшего и его можно
    рендерить на сервере для поисковиков. Нет записи — пустые поля.
    """
    ensure_product(db, product_id)
    row = db.execute("SELECT * FROM product_details WHERE product_id = ?", (product_id,)).fetchone()
    if not row:
        return {"description": {"ru": "", "uz": "", "en": ""}, "specs": []}
    return {"description": localized(row, "description"), "specs": json.loads(row["specs"])}


# Готовые комплекты главной: запрос, бюджет и ключ подписи на витрине
KIT_PRESETS = (
    ("kitchen", "Техника для кухни", 15_000_000),
    ("bedroom", "Мебель для спальни", 15_000_000),
    ("living", "Гостиная", 16_000_000),
)


@router.get("/api/showcase")
def showcase(db=Depends(get_db)):
    """Блоки главной: где разброс цен больше всего и примеры комплектов.

    Ответ гостевой, сумм в нём нет. По одному товару видно, на сколько процентов
    каждый магазин дороже самого дешёвого, по остальным — только наибольшая
    переплата. Так решил владелец: главная должна показывать пользу до входа.
    """
    offers: dict[str, list] = {}
    for r in db.execute("SELECT o.product_id, o.platform_id, o.price, p.category_id FROM live_offers o "
                        "JOIN products p ON p.id = o.product_id WHERE o.in_stock = 1 ORDER BY o.price"):
        offers.setdefault(r["product_id"], []).append(r)

    def over(price: int, own: list) -> int:
        return round((price / own[0]["price"] - 1) * 100)

    # Не больше двух товаров из раздела, чтобы блок не состоял из одной мебели
    top, taken = [], {}
    for pid, own in sorted(offers.items(), key=lambda kv: (-over(kv[1][-1]["price"], kv[1]), kv[0])):
        cat = own[0]["category_id"]
        if len(own) < 3 or over(own[-1]["price"], own) <= 0 or taken.get(cat, 0) == 2:
            continue
        taken[cat] = taken.get(cat, 0) + 1
        top.append((pid, own))
        if len(top) == 4:
            break

    # Крупно — тот, где переплата в деньгах заметнее
    main = max(top, key=lambda it: it[1][-1]["price"] - it[1][0]["price"], default=None)
    items = kits.load_items(db)
    return {
        "featured": main and {
            "id": main[0],
            "offers": [{"platform": o["platform_id"], "over": over(o["price"], main[1])} for o in main[1]],
        },
        "more": [{"id": pid, "over": over(own[-1]["price"], own)} for pid, own in top if not main or pid != main[0]],
        "kits": [{"key": key, "budget": budget, "ids": [it["id"] for it in kits.pick_kit(items, query, budget)]}
                 for key, query, budget in KIT_PRESETS],
    }
