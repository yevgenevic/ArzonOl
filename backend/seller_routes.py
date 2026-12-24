"""Кабинет продавца и его проверка в админке.

Продавец без своего сайта оставляет заявку. После одобрения он сам ставит цену и
наличие товарам из каталога; названия, фото и описания остаются за администратором.
Товара нет — продавец присылает название и фото, и решает снова администратор.
Цена, которую продавец не подтверждал неделю, скрывается (live_offers в db.py).
"""
import base64
import binascii
import re
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from catalog_routes import localized
from db import SELLER_PRICE_DAYS, get_db
from dependencies import current_user, ensure_product, ensure_region, require_admin, require_user
from schemas import (SellerApplyIn, SellerContactsIn, SellerDecisionIn, SellerOfferIn, ShopId, SuggestIn,
                     SuggestionDecisionIn)
from security import seller_limiter, upload_limiter

router = APIRouter()

DUE_DAYS = SELLER_PRICE_DAYS - 2  # за два дня до скрытия просим подтвердить цену
STATS_DAYS = 30
MAX_WAITING = 20  # предложенных товаров на проверке у одного продавца
MAX_PHOTO = 800_000
# Лишний или потерянный ноль: цена в разы меньше или больше всех остальных
TOO_LOW, TOO_HIGH = 0.3, 4
SIGNATURES = {"image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG\r\n\x1a\n", "image/webp": b"RIFF"}
COLORS = ("#1550e6", "#0f766e", "#b45309", "#7c3aed", "#be185d", "#0369a1", "#4d7c0f", "#c2410c")


# ---------- Фото ----------

def save_photo(db, user_id: int, data_url: str) -> str:
    """Фото из data:-адреса — в базу. Тип сверяется с содержимым: под видом фото не пройдёт ничего другого."""
    head, _, encoded = data_url.partition(",")
    mime = head[5:].split(";")[0]
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(422, "Фото не читается")
    if not raw.startswith(SIGNATURES[mime]) or (mime == "image/webp" and raw[8:12] != b"WEBP"):
        raise HTTPException(422, "Фото не читается")
    if len(raw) > MAX_PHOTO:
        raise HTTPException(413, "Фото слишком большое")
    photo_id = secrets.token_hex(12)
    db.execute("INSERT INTO photos (id, user_id, mime, data) VALUES (?,?,?,?)", (photo_id, user_id, mime, raw))
    return photo_id


def photo_url(photo_id: str | None) -> str | None:
    return f"/api/photos/{photo_id}" if photo_id else None


@router.get("/api/photos/{photo_id}")
def photo(photo_id: str, user=Depends(current_user), db=Depends(get_db)):
    row = db.execute("SELECT * FROM photos WHERE id = ?", (photo_id,)).fetchone()
    own = row and user and (user["is_admin"] or user["id"] == row["user_id"])
    if not row or not (row["is_public"] or own):
        raise HTTPException(404, "Фото не найдено")
    # Как кешировать, решает main.py: открытое фото — надолго, на проверке — никак
    headers = {"X-Photo": "public"} if row["is_public"] else {}
    return Response(row["data"], media_type=row["mime"], headers=headers)


# ---------- Что видит продавец ----------

def seller_of(db, user):
    return db.execute("SELECT * FROM sellers WHERE user_id = ?", (user["id"],)).fetchone()


def approved_seller(user=Depends(require_user), db=Depends(get_db)):
    if seller_limiter.limited(user["id"]):
        raise HTTPException(429, "Слишком много запросов")
    seller = seller_of(db, user)
    if not seller or seller["status"] != "approved":
        raise HTTPException(403, "Кабинет откроется после проверки заявки")
    return seller


def seller_dict(row) -> dict:
    return {"id": row["id"], "name": row["name"], "phone": row["phone"], "telegram": row["telegram"],
            "region": row["region"], "address": row["address"],
            "categories": [c for c in row["categories"].split(",") if c],
            "photo": photo_url(row["photo_id"]), "status": row["status"], "note": row["note"],
            "created": row["created_at"], "decided": row["decided_at"]}


def others_low(db, product_id: str, platform_id: str) -> int | None:
    """Самая низкая цена в наличии у остальных — с ней продавец сравнивает свою."""
    return db.execute("SELECT MIN(price) FROM live_offers WHERE product_id = ? AND platform_id != ? AND in_stock = 1",
                      (product_id, platform_id)).fetchone()[0]


def seller_offers(db, platform_id: str) -> list[dict]:
    # Просмотры — открытия страницы товара с того дня, как у продавца появилась на нём цена
    since = f"MAX(o.created_at, datetime('now', '-{STATS_DAYS} days'))"
    rows = db.execute(
        f"""SELECT o.product_id, o.price, o.in_stock, o.delivery, o.updated_at,
                   julianday('now') - julianday(o.updated_at) AS age,
                   g.brand, g.title_ru, g.title_uz, g.title_en, g.image, g.category_id,
                   (SELECT COUNT(*) FROM product_views v WHERE v.product_id = o.product_id AND v.created_at >= {since}) AS views,
                   (SELECT COUNT(*) FROM outbound_clicks c WHERE c.product_id = o.product_id AND c.platform_id = o.platform_id
                       AND c.created_at >= datetime('now', '-{STATS_DAYS} days')) AS contacts
              FROM offers o JOIN products g ON g.id = o.product_id
             WHERE o.platform_id = ? ORDER BY o.created_at, o.id""", (platform_id,)).fetchall()
    return [{
        "id": r["product_id"], "cat": r["category_id"], "brand": r["brand"], "title": localized(r, "title"),
        "image": r["image"], "price": r["price"], "inStock": bool(r["in_stock"]), "delivery": bool(r["delivery"]),
        "updated": r["updated_at"],
        # Через сколько дней цена скроется; 0 — уже скрыта
        "daysLeft": max(0, -int(-(SELLER_PRICE_DAYS - r["age"]) // 1)),
        "low": others_low(db, r["product_id"], platform_id),
        "views": r["views"], "contacts": r["contacts"],
    } for r in rows]


def contacts_by_day(db, platform_id: str) -> list[dict]:
    """Обращения за 30 дней по дням Ташкента, вместе с пустыми днями."""
    rows = {r["d"]: r["n"] for r in db.execute(
        f"""SELECT date(created_at, '+5 hours') d, COUNT(*) n FROM outbound_clicks
             WHERE platform_id = ? AND date(created_at, '+5 hours') > date('now', '+5 hours', '-{STATS_DAYS} days') GROUP BY d""",
        (platform_id,))}
    days = [db.execute("SELECT date('now', '+5 hours', ?)", (f"-{n} days",)).fetchone()[0] for n in range(STATS_DAYS - 1, -1, -1)]
    return [{"date": d, "count": rows.get(d, 0)} for d in days]


def shop_contacts(db, platform_id: str) -> int:
    return db.execute(f"""SELECT COUNT(*) FROM outbound_clicks WHERE platform_id = ? AND product_id IS NULL
                            AND created_at >= datetime('now', '-{STATS_DAYS} days')""", (platform_id,)).fetchone()[0]


def cabinet(db, seller) -> dict:
    if not seller:
        return {"seller": None, "offers": [], "suggestions": [], "days": [], "shopContacts": 0, "dueDays": 0}
    platform = seller["platform_id"]
    suggestions = db.execute("SELECT * FROM seller_suggestions WHERE seller_id = ? ORDER BY id DESC LIMIT 30", (seller["id"],))
    return {
        "seller": seller_dict(seller),
        "offers": seller_offers(db, platform) if platform else [],
        "suggestions": [suggestion_dict(r) for r in suggestions],
        "days": contacts_by_day(db, platform) if platform else [],
        # Со страницы магазина: к одному товару такие обращения не относятся
        "shopContacts": shop_contacts(db, platform) if platform else 0,
        "dueDays": SELLER_PRICE_DAYS - DUE_DAYS,
    }


def suggestion_dict(row) -> dict:
    return {"id": row["id"], "title": row["title"], "category": row["category_id"], "price": row["price"],
            "photo": photo_url(row["photo_id"]), "status": row["status"], "note": row["note"],
            "product": row["product_id"], "created": row["created_at"]}


@router.get("/api/seller")
def my_cabinet(user=Depends(require_user), db=Depends(get_db)):
    return cabinet(db, seller_of(db, user))


# ---------- Заявка и контакты ----------

def limit_uploads(user) -> None:
    if upload_limiter.limited(user["id"]):
        raise HTTPException(429, "Слишком много заявок. Повторите позже.")


@router.post("/api/seller/apply")
def apply(body: SellerApplyIn, user=Depends(require_user), db=Depends(get_db)):
    """Заявка. Пока её не проверили или отклонили, можно исправить и отправить ещё раз."""
    limit_uploads(user)
    ensure_region(db, body.region)
    ensure_categories(db, body.categories)
    seller = seller_of(db, user)
    if seller and seller["status"] in ("approved", "paused"):
        raise HTTPException(409, "Заявка уже проверена")
    with db:
        photo_id = save_photo(db, user["id"], body.photo) if body.photo else seller and seller["photo_id"]
        db.execute(
            """INSERT INTO sellers (user_id, name, phone, telegram, region, address, categories, photo_id)
               VALUES (?,?,?,?,?,?,?,?)
               ON CONFLICT(user_id) DO UPDATE SET name = excluded.name, phone = excluded.phone,
                   telegram = excluded.telegram, region = excluded.region, address = excluded.address,
                   categories = excluded.categories, photo_id = excluded.photo_id,
                   status = 'pending', note = '', created_at = datetime('now'), decided_at = NULL""",
            (user["id"], body.name, body.phone, body.telegram, body.region, body.address,
             ",".join(dict.fromkeys(body.categories)), photo_id),
        )
        if body.photo and seller and seller["photo_id"]:
            db.execute("DELETE FROM photos WHERE id = ?", (seller["photo_id"],))
    return cabinet(db, seller_of(db, user))


def ensure_categories(db, ids: list[str]) -> None:
    known = {r["id"] for r in db.execute("SELECT id FROM categories")}
    if not set(ids) <= known:
        raise HTTPException(422, "Неизвестный раздел")


def chat_url(telegram: str) -> str:
    return f"https://t.me/{telegram}" if telegram else ""


@router.put("/api/seller/contacts")
def update_contacts(body: SellerContactsIn, seller=Depends(approved_seller), user=Depends(require_user), db=Depends(get_db)):
    ensure_region(db, body.region)
    with db:
        db.execute("UPDATE sellers SET phone = ?, telegram = ?, region = ?, address = ? WHERE id = ?",
                   (body.phone, body.telegram, body.region, body.address, seller["id"]))
        db.execute("UPDATE offers SET url = ? WHERE platform_id = ?", (chat_url(body.telegram), seller["platform_id"]))
    return cabinet(db, seller_of(db, user))


# ---------- Цены ----------

def check_price(db, product_id: str, platform_id: str, price: int) -> None:
    low, high = db.execute("SELECT MIN(price), MAX(price) FROM live_offers WHERE product_id = ? AND platform_id != ?",
                           (product_id, platform_id)).fetchone()
    if low and not low * TOO_LOW <= price <= high * TOO_HIGH:
        raise HTTPException(422, f"price-range:{low}:{high}")


@router.put("/api/seller/offers/{product_id}")
def set_offer(product_id: str, body: SellerOfferIn, seller=Depends(approved_seller), db=Depends(get_db)):
    ensure_product(db, product_id)
    platform = seller["platform_id"]
    check_price(db, product_id, platform, body.price)
    values = (body.price, int(body.in_stock), int(body.delivery), chat_url(seller["telegram"]))
    with db:
        changed = db.execute(
            """UPDATE offers SET price = ?, in_stock = ?, delivery = ?, url = ?, updated_at = datetime('now')
                WHERE product_id = ? AND platform_id = ?""", (*values, product_id, platform)).rowcount
        if not changed:
            db.execute("""INSERT INTO offers (price, in_stock, delivery, url, product_id, platform_id, created_at)
                          VALUES (?,?,?,?,?,?, datetime('now'))""", (*values, product_id, platform))
    return cabinet(db, seller)


@router.delete("/api/seller/offers/{product_id}")
def remove_offer(product_id: str, seller=Depends(approved_seller), db=Depends(get_db)):
    with db:
        db.execute("DELETE FROM offers WHERE product_id = ? AND platform_id = ?", (product_id, seller["platform_id"]))
    return cabinet(db, seller)


@router.post("/api/seller/confirm")
def confirm_prices(seller=Depends(approved_seller), db=Depends(get_db)):
    """«Цены не изменились»: все цены снова свежие, скрытые возвращаются на сайт."""
    with db:
        db.execute("UPDATE offers SET updated_at = datetime('now') WHERE platform_id = ?", (seller["platform_id"],))
    return cabinet(db, seller)


@router.post("/api/seller/suggest")
def suggest(body: SuggestIn, seller=Depends(approved_seller), user=Depends(require_user), db=Depends(get_db)):
    limit_uploads(user)
    ensure_categories(db, [body.category_id])
    waiting = db.execute("SELECT COUNT(*) FROM seller_suggestions WHERE seller_id = ? AND status = 'pending'", (seller["id"],)).fetchone()[0]
    if waiting >= MAX_WAITING:
        raise HTTPException(409, "Дождитесь проверки прежних товаров")
    with db:
        photo_id = save_photo(db, user["id"], body.photo)
        db.execute("INSERT INTO seller_suggestions (seller_id, category_id, title, price, photo_id) VALUES (?,?,?,?,?)",
                   (seller["id"], body.category_id, body.title, body.price, photo_id))
    return cabinet(db, seller)


# ---------- Страница магазина ----------

@router.get("/api/shops/{seller_id}")
def shop(seller_id: ShopId, user=Depends(current_user), db=Depends(get_db)):
    """Все товары продавца. Гостю — название, город и что продаётся: цены магазина, адрес и
    контакты открываются после входа, как и на странице товара. Порядок от цены не зависит."""
    seller = db.execute("SELECT * FROM sellers WHERE id = ? AND status = 'approved'", (seller_id,)).fetchone()
    if not seller:
        raise HTTPException(404, "Магазин не найден")
    unlocked = user is not None
    rows = db.execute("SELECT * FROM live_offers WHERE platform_id = ? ORDER BY in_stock DESC, created_at, id", (seller["platform_id"],)).fetchall()
    return {
        "id": seller["id"], "name": seller["name"], "region": seller["region"],
        "categories": [c for c in seller["categories"].split(",") if c],
        "since": seller["created_at"], "unlocked": unlocked,
        **({k: seller[k] for k in ("address", "phone", "telegram")} if unlocked else {}),
        "offers": [{
            "id": r["product_id"], "inStock": bool(r["in_stock"]), "delivery": bool(r["delivery"]),
            **({"price": r["price"], "low": others_low(db, r["product_id"], seller["platform_id"])} if unlocked else {}),
        } for r in rows],
    }


# ---------- Проверка в админке ----------

@router.get("/api/admin/sellers")
def admin_sellers(admin=Depends(require_admin), db=Depends(get_db)):
    sellers = db.execute(
        f"""SELECT s.*, u.email, r.name_ru, r.name_uz, r.name_en,
                  (SELECT COUNT(*) FROM offers o WHERE o.platform_id = s.platform_id) AS offers,
                  (SELECT COUNT(*) FROM live_offers o WHERE o.platform_id = s.platform_id) AS live,
                  (SELECT COUNT(*) FROM outbound_clicks c WHERE c.platform_id = s.platform_id
                      AND c.created_at >= datetime('now', '-{STATS_DAYS} days')) AS contacts
             FROM sellers s JOIN users u ON u.id = s.user_id JOIN regions r ON r.id = s.region
            ORDER BY s.status != 'pending', s.created_at DESC, s.id DESC""").fetchall()
    suggestions = db.execute(
        """SELECT g.*, s.name AS seller FROM seller_suggestions g JOIN sellers s ON s.id = g.seller_id
            ORDER BY g.status != 'pending', g.created_at DESC, g.id DESC LIMIT 100""").fetchall()
    return {
        "sellers": [{**seller_dict(r), "city": localized(r, "name"), "email": r["email"],
                     "offers": r["offers"], "live": r["live"], "contacts": r["contacts"]} for r in sellers],
        "suggestions": [{**suggestion_dict(r), "seller": r["seller"]} for r in suggestions],
        "categories": [{"id": r["id"], "label": localized(r, "label")} for r in db.execute("SELECT * FROM categories ORDER BY position")],
        "waiting": sum(r["status"] == "pending" for r in sellers) + sum(r["status"] == "pending" for r in suggestions),
    }


@router.post("/api/admin/sellers/{seller_id}")
def decide_seller(seller_id: int, body: SellerDecisionIn, admin=Depends(require_admin), db=Depends(get_db)):
    """Одобрить, отклонить или скрыть с сайта. Скрытого можно вернуть — снова «одобрить»."""
    seller = db.execute("SELECT * FROM sellers WHERE id = ?", (seller_id,)).fetchone()
    if not seller:
        raise HTTPException(404, "Продавец не найден")
    # Отклоняют только заявку, скрывают только одобренного
    allowed = {"approved": ("pending", "rejected", "paused"), "rejected": ("pending",), "paused": ("approved",)}
    if seller["status"] not in allowed[body.decision]:
        raise HTTPException(409, "Заявка уже изменилась. Обновите список.")
    platform = seller["platform_id"]
    with db:
        if body.decision == "approved":
            platform = platform or f"seller-{seller_id}"
            db.execute(
                """INSERT INTO platforms (id, name, color, kind, status) VALUES (?,?,?,'seller','active')
                   ON CONFLICT(id) DO UPDATE SET name = excluded.name, status = 'active'""",
                (platform, seller["name"], COLORS[seller_id % len(COLORS)]))
        elif platform:
            db.execute("UPDATE platforms SET status = 'paused' WHERE id = ?", (platform,))
        db.execute("UPDATE sellers SET status = ?, note = ?, platform_id = ?, decided_at = datetime('now') WHERE id = ?",
                   (body.decision, "" if body.decision == "approved" else body.note.strip(), platform, seller_id))
    return admin_sellers(admin, db)


def new_product_id(db) -> str:
    last = max((int(r["id"][1:]) for r in db.execute("SELECT id FROM products WHERE id GLOB 'p[0-9]*'")
                if re.fullmatch(r"p\d+", r["id"])), default=0)
    return f"p{last + 1}"


@router.post("/api/admin/suggestions/{suggestion_id}")
def decide_suggestion(suggestion_id: int, body: SuggestionDecisionIn, admin=Depends(require_admin), db=Depends(get_db)):
    """Одобренный товар появляется в каталоге с названием от администратора и ценой продавца."""
    row = db.execute("""SELECT g.*, s.platform_id, s.telegram, s.status AS seller_status FROM seller_suggestions g
                          JOIN sellers s ON s.id = g.seller_id WHERE g.id = ?""", (suggestion_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Товар не найден")
    if row["status"] != "pending":
        raise HTTPException(409, "Товар уже проверен. Обновите список.")
    product_id = None
    with db:
        if body.decision == "approved":
            brand, titles = " ".join(body.brand.split()), [" ".join(t.split()) for t in (body.title_ru, body.title_uz, body.title_en)]
            if not brand or not all(titles):
                raise HTTPException(422, "Нужны бренд и название на трёх языках")
            ensure_categories(db, [body.category_id])
            product_id = new_product_id(db)
            image = photo_url(row["photo_id"])
            db.execute("""INSERT INTO products (id, category_id, brand, title_ru, title_uz, title_en, image) VALUES (?,?,?,?,?,?,?)""",
                       (product_id, body.category_id, brand, *titles, image))
            db.execute("INSERT INTO product_images (product_id, path) VALUES (?,?)", (product_id, image))
            db.execute("UPDATE photos SET is_public = 1 WHERE id = ?", (row["photo_id"],))
            db.execute("""INSERT INTO offers (product_id, platform_id, price, in_stock, delivery, url, created_at)
                          VALUES (?,?,?,1,0,?,datetime('now'))""",
                       (product_id, row["platform_id"], row["price"], chat_url(row["telegram"])))
        db.execute("UPDATE seller_suggestions SET status = ?, note = ?, product_id = ?, decided_at = datetime('now') WHERE id = ?",
                   (body.decision, "" if body.decision == "approved" else body.note.strip(), product_id, suggestion_id))
    return admin_sellers(admin, db)
