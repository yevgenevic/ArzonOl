"""admin routes for the demo application."""
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from config import DEMO
from db import get_db
from dependencies import require_admin
from schemas import CreatePlatformIn, SaveIntegrationIn, TestIntegrationIn
from catalog_routes import localized

router = APIRouter()

@router.get("/api/stats")
def stats(user=Depends(require_admin), db=Depends(get_db)):
    """Сводка для демонстрации: что лежит в базе."""
    def one(sql: str, *a):
        return db.execute(sql, a).fetchone()[0]

    top = db.execute(
        """SELECT query, COUNT(*) n FROM search_queries
           GROUP BY lower(query) ORDER BY n DESC LIMIT 5"""
    ).fetchall()
    return {
        "users": one("SELECT COUNT(*) FROM users"),
        "products": one("SELECT COUNT(*) FROM products"),
        "offers": one("SELECT COUNT(*) FROM offers"),
        "tracked": one("SELECT COUNT(*) FROM tracked_products"),
        "searches": one("SELECT COUNT(*) FROM search_queries"),
        "views": one("SELECT COUNT(*) FROM product_views"),
        "topQueries": [{"query": r["query"], "count": r["n"]} for r in top],
    }


# Дни и часы — по Ташкенту: в базе время UTC
LOCAL = "'+5 hours'"
PERIODS = (30, 90, 364)  # 364 — год ровно из 52 недель
EVENTS = {"views": "product_views", "searches": "search_queries", "tracked": "tracked_products", "clicks": "outbound_clicks"}


@router.get("/api/stats/full")
def stats_full(days: int = 30, user=Depends(require_admin), db=Depends(get_db)):
    """Вкладка «Спрос»: события за период, прошлый такой же период и сводки."""
    if days not in PERIODS:
        raise HTTPException(422, "Период: 30, 90 или 364 дня")
    return demand_report(db, days, datetime.now(timezone(timedelta(hours=5))).date())


def demand_report(db, days: int, today: date) -> dict:
    """Отчёт за `days` дней, кончая `today`. Отдельно от адреса: из него же снимок для демо (demo_snapshot.py)."""
    start = today - timedelta(days=days - 1)
    since = start.isoformat()
    before = (start - timedelta(days=days)).isoformat()

    def scalar(sql: str, *args) -> int:
        return db.execute(sql, args).fetchone()[0]

    def in_period(column: str = "created_at") -> str:
        return f"date({column}, {LOCAL}) >= '{since}'"

    # Каждый день периода, в том числе пустые: иначе линия соединит дни через провал
    daily = {(start + timedelta(days=n)).isoformat(): dict.fromkeys(EVENTS, 0) for n in range(days)}
    previous = {}
    for name, table in EVENTS.items():
        for row in db.execute(f"SELECT date(created_at, {LOCAL}) d, COUNT(*) n FROM {table} WHERE {in_period()} GROUP BY d"):
            if row["d"] in daily:
                daily[row["d"]][name] = row["n"]
        previous[name] = scalar(
            f"SELECT COUNT(*) FROM {table} WHERE date(created_at, {LOCAL}) >= ? AND date(created_at, {LOCAL}) < ?", before, since)
    totals = {name: sum(day[name] for day in daily.values()) for name in EVENTS}

    # Когда заходят: 7 дней недели с понедельника × 24 часа
    hours = [[0] * 24 for _ in range(7)]
    for table in ("product_views", "search_queries"):
        for row in db.execute(
                f"""SELECT CAST(strftime('%w', created_at, {LOCAL}) AS INTEGER) w,
                           CAST(strftime('%H', created_at, {LOCAL}) AS INTEGER) h, COUNT(*) n
                      FROM {table} WHERE {in_period()} GROUP BY w, h"""):
            hours[(row["w"] + 6) % 7][row["h"]] += row["n"]

    # Путь покупателя. Считаем людей, а не нажатия, и только вошедших: гостя не узнать.
    # Каждый шаг — часть предыдущего
    def people(table: str, extra: str = "") -> set:
        return {r[0] for r in db.execute(f"SELECT DISTINCT user_id FROM {table} WHERE user_id IS NOT NULL AND {in_period()} {extra}")}

    viewed = people("product_views")
    tracking = viewed & {r[0] for r in db.execute("SELECT DISTINCT user_id FROM tracked_products")}
    priced = tracking & {r[0] for r in db.execute("SELECT DISTINCT user_id FROM tracked_products WHERE target_price IS NOT NULL")}
    went = priced & people("outbound_clicks")

    top_queries = db.execute(
        f"""SELECT query, COUNT(*) n FROM search_queries WHERE {in_period()}
            GROUP BY lower(query) ORDER BY n DESC, query LIMIT 8"""
    ).fetchall()

    # Ни разу ничего не нашли: подсказка, какие товары добавить в каталог
    not_found = db.execute(
        f"""SELECT query, COUNT(*) n FROM search_queries WHERE {in_period()}
            GROUP BY lower(query) HAVING MAX(results) = 0 ORDER BY n DESC, query LIMIT 8"""
    ).fetchall()

    top_viewed = db.execute(
        f"""SELECT p.id, p.title_ru, p.title_uz, p.title_en, COUNT(*) n
             FROM product_views v JOIN products p ON p.id = v.product_id WHERE {in_period("v.created_at")}
            GROUP BY p.id ORDER BY n DESC, p.id LIMIT 8"""
    ).fetchall()

    by_region = db.execute(
        """SELECT u.region, r.name_ru, r.name_uz, r.name_en, COUNT(*) n
             FROM users u LEFT JOIN regions r ON r.id = u.region
            GROUP BY u.region ORDER BY n DESC, u.region LIMIT 8"""
    ).fetchall()

    # Средняя цена, которую люди назвали как желаемую, против текущей минимальной.
    # Это и есть заявленная готовность платить — самые ценные данные сервиса.
    most_wanted = db.execute(
        """SELECT p.id, p.brand, p.title_ru, p.title_uz, p.title_en, p.image,
                  COUNT(*) AS watchers,
                  CAST(AVG(tp.target_price) AS INTEGER) AS avg_target,
                  (SELECT MIN(price) FROM live_offers o
                    WHERE o.product_id = p.id AND o.in_stock = 1) AS current_price
             FROM tracked_products tp JOIN products p ON p.id = tp.product_id
            WHERE tp.target_price IS NOT NULL
            GROUP BY p.id ORDER BY watchers DESC, avg_target DESC LIMIT 6"""
    ).fetchall()

    # Переходы в магазины — то, за что платят партнёры
    clicks_by_platform = db.execute(
        f"""SELECT p.id, p.name, COUNT(c.id) n FROM outbound_clicks c JOIN platforms p ON p.id = c.platform_id
            WHERE {in_period("c.created_at")}
            GROUP BY p.id ORDER BY n DESC, p.name LIMIT 8"""
    ).fetchall()
    top_clicked = db.execute(
        f"""SELECT p.title_ru, p.title_uz, p.title_en, COUNT(*) n FROM outbound_clicks c
             JOIN products p ON p.id = c.product_id
            WHERE {in_period("c.created_at")}
            GROUP BY p.id ORDER BY n DESC, p.id LIMIT 8"""
    ).fetchall()

    return {
        "days": days,
        "daily": [{"date": day, **counts} for day, counts in daily.items()],
        "totals": totals,
        "previous": previous,
        "hours": hours,
        "funnel": {"viewed": len(viewed), "tracking": len(tracking), "priced": len(priced), "went": len(went)},
        "searchesFound": scalar(f"SELECT COUNT(*) FROM search_queries WHERE results > 0 AND {in_period()}"),
        "memberViews": scalar(f"SELECT COUNT(*) FROM product_views WHERE user_id IS NOT NULL AND {in_period()}"),
        "users": scalar("SELECT COUNT(*) FROM users"),
        "tracked": scalar("SELECT COUNT(*) FROM tracked_products"),
        "withTarget": scalar("SELECT COUNT(*) FROM tracked_products WHERE target_price IS NOT NULL"),
        "clicksByPlatform": [{"id": r["id"], "platform": r["name"], "count": r["n"]} for r in clicks_by_platform],
        "topClicked": [{"title": localized(r, "title"), "clicks": r["n"]} for r in top_clicked],
        "topQueries": [{"query": r["query"], "count": r["n"]} for r in top_queries],
        "notFound": [{"query": r["query"], "count": r["n"]} for r in not_found],
        # Названия словарём { ru, uz, en } — язык выбирает админка
        "topViewed": [{"title": localized(r, "title"), "views": r["n"]} for r in top_viewed],
        "byRegion": [
            {"region": localized(r, "name") if r["name_ru"] is not None else r["region"], "count": r["n"]}
            for r in by_region
        ],
        "mostWanted": [
            {"title": localized(r, "title"), "brand": r["brand"], "image": "/" + r["image"].lstrip("/"),
             "watchers": r["watchers"], "avgTarget": r["avg_target"],
             "current": r["current_price"]}
            for r in most_wanted
        ],
    }


@router.get("/api/admin/integrations")
def admin_integrations(user=Depends(require_admin), db=Depends(get_db)):
    """Список всех подключенных маркетплейсов, статусы и параметры интеграции."""
    platforms = db.execute(
        """SELECT p.*,
                  (SELECT COUNT(*) FROM offers o WHERE o.platform_id = p.id) AS offers_count,
                  (SELECT COUNT(*) FROM offers o WHERE o.platform_id = p.id AND o.in_stock = 1) AS in_stock_count
             FROM platforms p WHERE p.kind != 'seller' ORDER BY offers_count DESC"""
    ).fetchall()

    recent_logs = db.execute(
        """SELECT sl.*, p.name AS platform_name, p.color AS platform_color
             FROM sync_logs sl JOIN platforms p ON p.id = sl.platform_id
            ORDER BY sl.created_at DESC LIMIT 15"""
    ).fetchall()

    return {
        "platforms": [
            {
                "id": r["id"],
                "name": r["name"],
                "color": r["color"],
                "site_url": r["site_url"] or "",
                "has_api_key": bool(r["api_key"]),
                "feed_url": r["feed_url"] or "",
                "affiliate_params": r["affiliate_params"] or "",
                "integration_type": r["integration_type"] or "api",
                "sync_interval": r["sync_interval"] or 60,
                "last_sync_at": r["last_sync_at"],
                "status": r["status"] or "active",
                # Подключён — когда цены хоть раз пришли из магазина. В демо таких нет
                "connected": bool(r["last_sync_at"]) and not DEMO,
                "offers_count": r["offers_count"],
                "in_stock_count": r["in_stock_count"],
            }
            for r in platforms
        ],
        "logs": [
            {
                "id": r["id"],
                "platform_id": r["platform_id"],
                "platform_name": r["platform_name"],
                "platform_color": r["platform_color"],
                "status": r["status"],
                "items_updated": r["items_updated"],
                "message": r["message"],
                "created_at": r["created_at"],
            }
            for r in recent_logs
        ],
        "summary": {
            "total_platforms": len(platforms),
            "active_platforms": sum(1 for r in platforms if (r["status"] or "active") == "active"),
            "total_offers": sum(r["offers_count"] for r in platforms),
            "last_sync": max((r["last_sync_at"] for r in platforms if r["last_sync_at"]), default=None),
        }
    }


@router.post("/api/admin/integrations/save")
def admin_save_integration(body: SaveIntegrationIn, user=Depends(require_admin), db=Depends(get_db)):
    """Сохранение ключей и параметров интеграции маркетплейса."""
    p = db.execute("SELECT id FROM platforms WHERE id = ? AND kind != 'seller'", (body.platform_id,)).fetchone()
    if not p:
        raise HTTPException(404, "Маркетплейс не найден")

    with db:
        db.execute(
            """UPDATE platforms
                  SET api_key = CASE WHEN ? = '' THEN api_key ELSE ? END, feed_url = ?, integration_type = ?,
                      sync_interval = ?, status = ?, affiliate_params = ?
                WHERE id = ?""",
            (body.api_key.strip(), body.api_key.strip(), body.feed_url.strip(), body.integration_type,
             body.sync_interval, body.status, body.affiliate_params.strip(), body.platform_id)
        )
    return {"ok": True, "message": "Параметры интеграции сохранены"}


@router.post("/api/admin/integrations/test")
def admin_test_integration(body: TestIntegrationIn, user=Depends(require_admin), db=Depends(get_db)):
    """Тестовая проверка связи с API или Feed маркетплейса."""
    if not db.execute("SELECT 1 FROM platforms WHERE id = ? AND kind != 'seller'", (body.platform_id,)).fetchone():
        raise HTTPException(404, "Маркетплейс не найден")
    return {"success": True, "demo": True, "status": "demo", "latency_ms": None,
            "message": "Демо: формат настроек проверен. Запрос к магазину не выполнялся."}


@router.post("/api/admin/integrations/sync/{platform_id}")
def admin_sync_platform(platform_id: str, user=Depends(require_admin), db=Depends(get_db)):
    """Ручной запуск синхронизации цен для одного маркетплейса."""
    p = db.execute("SELECT * FROM platforms WHERE id = ? AND kind != 'seller'", (platform_id,)).fetchone()
    if not p:
        raise HTTPException(404, "Маркетплейс не найден")

    if p["status"] == "paused":
        raise HTTPException(409, "Площадка приостановлена")
    with db:
        db.execute("INSERT INTO sync_logs (platform_id, status, items_updated, message) VALUES (?, 'demo', 0, ?)",
                   (platform_id, "Демо-запуск: цены не обновлялись, внешний запрос не выполнялся"))
    return {"ok": True, "demo": True, "platform_id": platform_id, "items_updated": 0,
            "message": "Демо-запуск завершён. Цены и даты проверки не изменены."}


@router.post("/api/admin/integrations/sync-all")
def admin_sync_all(user=Depends(require_admin), db=Depends(get_db)):
    """Синхронизация всех активных маркетплейсов."""
    platforms = db.execute("SELECT id FROM platforms WHERE status != 'paused' AND kind != 'seller'").fetchall()
    with db:
        for p in platforms:
            db.execute("INSERT INTO sync_logs (platform_id, status, items_updated, message) VALUES (?, 'demo', 0, ?)",
                       (p["id"], "Демо-запуск: цены не обновлялись, внешний запрос не выполнялся"))
    return {"ok": True, "demo": True, "platforms_count": len(platforms), "total_items_updated": 0,
            "message": "Демо-запуск завершён. Внешние магазины не подключены."}


@router.post("/api/admin/platforms/create")
def admin_create_platform(body: CreatePlatformIn, user=Depends(require_admin), db=Depends(get_db)):
    """Добавление нового маркетплейса/магазина в агрегатор."""
    pid = body.id.strip().lower()
    if pid.startswith("seller-"):
        raise HTTPException(400, "ID «seller-…» занят продавцами из кабинета")
    exists = db.execute("SELECT id FROM platforms WHERE id = ?", (pid,)).fetchone()
    if exists:
        raise HTTPException(400, "Маркетплейс с таким ID уже существует")

    with db:
        db.execute(
            """INSERT INTO platforms (id, name, color, site_url, api_key, feed_url, integration_type, status, last_sync_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 'active', NULL)""",
            (pid, body.name.strip(), body.color.strip(), body.site_url.strip(),
             body.api_key.strip(), body.feed_url.strip(), body.integration_type)
        )
        db.execute(
            """INSERT INTO sync_logs (platform_id, status, items_updated, message, created_at)
               VALUES (?, 'success', 0, 'Маркетплейс добавлен в систему', datetime('now'))""",
            (pid,)
        )

    return {"ok": True, "message": f"Маркетплейс «{body.name}» успешно добавлен"}
