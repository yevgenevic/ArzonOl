"""Переход в магазин через ArzonOL: запись клика и партнёрская метка.

Сайт зарабатывает на переходах, поэтому ссылка в магазин ведёт не прямо, а
через /api/go/{товар}/{магазин}. Сервер записывает клик, добавляет к адресу
параметры из договора с магазином и перенаправляет покупателя. Номер клика
({click_id}) магазин возвращает в отчёте — по нему сверяются выплаты.
"""
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse

from db import get_db
from dependencies import current_user
from security import analytics_limiter

router = APIRouter()

DEFAULT_PARAMS = "utm_source=arzonol&utm_medium=referral&utm_campaign=price_compare"
SOURCES = {"sheet", "page", "buy", "compare", ""}
# Роботы ходят по ссылкам сами: их переходы партнёру не засчитать
BOT = re.compile(r"bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python-requests|headless", re.I)


def partner_url(url: str, params: str, click_id: int | None) -> str:
    """Адрес магазина с параметрами из договора. Свои параметры магазина
    сохраняются; одинаковые ключи заменяются нашими."""
    parts = urlsplit(url)
    template = (params or DEFAULT_PARAMS).replace("{click_id}", str(click_id or ""))
    ours = parse_qsl(template.lstrip("?&"), keep_blank_values=True)
    keys = {k for k, _ in ours}
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k not in keys] + ours
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


@router.get("/api/go/{product_id}/{platform_id}")
def go(product_id: str, platform_id: str, request: Request, src: str = "", user=Depends(current_user), db=Depends(get_db)):
    row = db.execute(
        """SELECT o.url, o.price, p.affiliate_params FROM offers o JOIN platforms p ON p.id = o.platform_id
            WHERE o.product_id = ? AND o.platform_id = ? ORDER BY o.in_stock DESC, o.price LIMIT 1""",
        (product_id, platform_id),
    ).fetchone()
    # Только настоящие адреса магазинов: заглушки демо-каталога и чужие схемы — нет
    if not row or not re.match(r"^https?://[^/\s]+", row["url"] or ""):
        raise HTTPException(404, "Предложение не найдено")

    click_id = None
    agent = request.headers.get("user-agent", "")
    host = request.client.host if request.client else "unknown"
    # Робот и частые переходы с одного адреса не пишутся, но покупатель всё равно уходит в магазин
    if agent and not BOT.search(agent) and not analytics_limiter.limited(host):
        with db:
            click_id = db.execute(
                "INSERT INTO outbound_clicks (product_id, platform_id, user_id, price, source) VALUES (?,?,?,?,?)",
                (product_id, platform_id, user["id"] if user else None, row["price"], src if src in SOURCES else ""),
            ).lastrowid

    response = RedirectResponse(partner_url(row["url"], row["affiliate_params"], click_id), status_code=302)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    return response
