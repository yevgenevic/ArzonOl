"""profile routes for the demo application."""
from fastapi import APIRouter, Depends, HTTPException, Request, Body
from fastapi.responses import HTMLResponse
from typing import Annotated
from db import get_db
import auth
import price_letters
from config import SESSION_COOKIE
from dependencies import check_auth_limit, current_user, ensure_product, ensure_region, limit_analytics, require_user, user_dict
from schemas import LettersIn, PasswordIn, ProfileIn, SearchIn, TrackIn
from catalog_routes import localized

router = APIRouter()

@router.get("/api/tracked")
def tracked_list(user=Depends(require_user), db=Depends(get_db)):
    rows = db.execute(
        "SELECT product_id, target_price, contact FROM tracked_products WHERE user_id = ?",
        (user["id"],),
    ).fetchall()
    return {"tracked": [dict(r) for r in rows]}


@router.post("/api/tracked")
def track(body: TrackIn, user=Depends(require_user), db=Depends(get_db)):
    ensure_product(db, body.product_id)
    with db:
        db.execute(
            """INSERT INTO tracked_products (user_id, product_id, target_price, contact)
               VALUES (?,?,?,?)
               ON CONFLICT(user_id, product_id)
               DO UPDATE SET target_price = excluded.target_price, contact = excluded.contact, letter = ''""",
            (user["id"], body.product_id, body.target_price, body.contact),
        )
        if body.letters is not None:
            price_letters.choose(db, user["id"], body.letters)
        price_letters.arm(db, user["id"])
    return {"ok": True}


@router.delete("/api/tracked/{product_id}")
def untrack(product_id: str, user=Depends(require_user), db=Depends(get_db)):
    with db:
        db.execute(
            "DELETE FROM tracked_products WHERE user_id = ? AND product_id = ?",
            (user["id"], product_id),
        )
    return {"ok": True}


@router.put("/api/profile")
def update_profile(body: ProfileIn, user=Depends(require_user), db=Depends(get_db)):
    ensure_region(db, body.region)
    with db:
        db.execute(
            "UPDATE users SET name = ?, region = ?, lang = ? WHERE id = ?",
            (body.name, body.region, body.lang, user["id"]),
        )
    row = db.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return {"user": user_dict(row)}


@router.put("/api/profile/letters")
def choose_letters(body: LettersIn, user=Depends(require_user), db=Depends(get_db)):
    with db:
        price_letters.choose(db, user["id"], body.on)
    return {"user": user_dict(db.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone())}


def owner_of(db, key):
    return db.execute("SELECT id, lang FROM users WHERE letters_key = ? AND letters_key != ''", (key,)).fetchone()


@router.get("/api/letters/{key}", response_class=HTMLResponse)
def letters_page(key: str, db=Depends(get_db)):
    """Ссылка «Не присылать» из письма. Сама ничего не меняет: почта открывает ссылки для проверки."""
    owner = owner_of(db, key)
    return HTMLResponse(price_letters.off_page(owner["lang"], done=False) if owner else price_letters.lost_page(), 200 if owner else 404)


@router.post("/api/letters/{key}", response_class=HTMLResponse)
def letters_off(key: str, db=Depends(get_db)):
    """Кнопка на этой странице или «Отписаться» в самой почте. Входа не требует."""
    owner = owner_of(db, key)
    if not owner:
        return HTMLResponse(price_letters.lost_page(), 404)
    with db:
        price_letters.choose(db, owner["id"], False)
    return HTMLResponse(price_letters.off_page(owner["lang"], done=True))


@router.post("/api/profile/password")
def change_password(body: PasswordIn, request: Request, user=Depends(require_user), db=Depends(get_db)):
    check_auth_limit(request)
    if not auth.verify_password(body.current_password, user["password_hash"]):
        raise HTTPException(400, "Текущий пароль неверен")

    token = request.cookies.get(SESSION_COOKIE, "")
    with db:
        db.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (auth.hash_password(body.new_password), user["id"]),
        )
        # Остальные сессии закрываем: смена пароля должна выкидывать чужие входы
        db.execute("DELETE FROM sessions WHERE user_id = ? AND token != ?", (user["id"], token))
        db.execute("DELETE FROM password_resets WHERE user_id = ?", (user["id"],))
    return {"ok": True}


@router.get("/api/profile/activity")
def profile_activity(user=Depends(require_user), db=Depends(get_db)):
    """История действий пользователя для личного кабинета."""
    # Один и тот же запрос ищут не раз: в списке он один, с последней датой
    searches = db.execute(
        """SELECT query, MAX(created_at) AS seen FROM search_queries
            WHERE user_id = ? GROUP BY query ORDER BY seen DESC LIMIT 10""",
        (user["id"],),
    ).fetchall()

    # v.price рядом с MAX() SQLite берёт из той же, последней строки просмотра
    viewed = db.execute(
        """SELECT p.id, p.brand, p.title_ru, p.title_uz, p.title_en, p.image, MAX(v.created_at) AS seen, v.price
             FROM product_views v JOIN products p ON p.id = v.product_id
            WHERE v.user_id = ?
            GROUP BY p.id ORDER BY seen DESC LIMIT 8""",
        (user["id"],),
    ).fetchall()

    return {
        "searches": [{"query": r["query"], "at": r["seen"]} for r in searches],
        "viewed": [
            # Название словарём, как в /api/products: язык выбирает фронтенд
            {"id": r["id"], "brand": r["brand"], "title": localized(r, "title"),
             "image": "/" + r["image"].lstrip("/"), "at": r["seen"], "price": r["price"]}
            for r in viewed
        ],
        "since": user["created_at"],
    }


@router.get("/api/notifications")
def notifications(user=Depends(require_user), db=Depends(get_db)):
    """Отслеживания, где цена уже достигла заявленной цели.

    Это и есть замкнутый цикл сервиса: человек назвал цену, мы следим,
    при достижении показываем. Сравнение идёт с минимальной ценой в наличии —
    предложение, которого нет на складе, целью считать нельзя.
    """
    rows = db.execute(
        """SELECT tp.product_id, tp.target_price,
                  (SELECT MIN(price) FROM live_offers o
                    WHERE o.product_id = tp.product_id AND o.in_stock = 1) AS current_price
             FROM tracked_products tp
            WHERE tp.user_id = ? AND tp.target_price IS NOT NULL""",
        (user["id"],),
    ).fetchall()

    hits = [
        {"product_id": r["product_id"], "target": r["target_price"], "current": r["current_price"]}
        for r in rows
        if r["current_price"] is not None and r["current_price"] <= r["target_price"]
    ]
    return {"notifications": hits}


@router.get("/api/compare")
def compare_list(user=Depends(require_user), db=Depends(get_db)):
    rows = db.execute(
        "SELECT product_id FROM compare_items WHERE user_id = ?", (user["id"],)
    ).fetchall()
    return {"compare": [r["product_id"] for r in rows]}


@router.put("/api/compare")
def compare_replace(ids: Annotated[list[str], Body(max_length=4)], user=Depends(require_user), db=Depends(get_db)):
    for pid in ids:
        ensure_product(db, pid)
    with db:
        db.execute("DELETE FROM compare_items WHERE user_id = ?", (user["id"],))
        for pid in ids[:4]:
            db.execute(
                "INSERT OR IGNORE INTO compare_items (user_id, product_id) VALUES (?,?)",
                (user["id"], pid),
            )
    return {"ok": True}


@router.post("/api/analytics/search")
def log_search(body: SearchIn, request: Request, user=Depends(current_user), db=Depends(get_db)):
    limit_analytics(request)
    q = body.query.strip()
    if not q:
        return {"ok": True}
    with db:
        db.execute(
            "INSERT INTO search_queries (user_id, query, results, lang) VALUES (?,?,?,?)",
            (user["id"] if user else None, q[:200], body.results, body.lang),
        )
    return {"ok": True}


@router.post("/api/analytics/view/{product_id}")
def log_view(product_id: str, request: Request, user=Depends(current_user), db=Depends(get_db)):
    ensure_product(db, product_id)
    limit_analytics(request)
    with db:
        db.execute(
            """INSERT INTO product_views (user_id, product_id, price) VALUES (?, ?,
                 (SELECT MIN(price) FROM live_offers WHERE product_id = ? AND in_stock = 1))""",
            (user["id"] if user else None, product_id, product_id),
        )
    return {"ok": True}
