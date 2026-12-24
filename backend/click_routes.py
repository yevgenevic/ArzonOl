"""Переход в магазин через ArzonOL: запись клика и партнёрская метка.

Сайт зарабатывает на переходах, поэтому ссылка в магазин ведёт не прямо, а
через /api/go/{товар}/{магазин}. Сервер записывает клик, добавляет к адресу
параметры из договора с магазином и перенаправляет покупателя. Номер клика
({click_id}) магазин возвращает в отчёте — по нему сверяются выплаты.
"""
import re
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse

from db import get_db
from dependencies import current_user
from security import analytics_limiter

router = APIRouter()

DEFAULT_PARAMS = "utm_source=arzonol&utm_medium=referral&utm_campaign=price_compare"
SOURCES = {"sheet", "page", "buy", "compare", "call", ""}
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


# Готовое сообщение продавцу: он видит, что покупатель пришёл с сайта и о каком товаре речь
HELLO = {
    "ru": "Здравствуйте! Пишу с сайта ArzonOL. {title} за {price} сум ещё есть в наличии?",
    "uz": "Assalomu alaykum! ArzonOL saytidan yozyapman. {title} {price} so‘mga hali bormi?",
    "en": "Hello! I found you on ArzonOL. Is {title} for {price} UZS still in stock?",
}


def seller_chat(url: str, row, lang: str) -> str:
    lang = lang if lang in HELLO else "ru"
    text = HELLO[lang].format(title=row[f"title_{lang}"], price=f"{row['price']:,}".replace(",", " "))
    return f"{url}?text={quote(text)}"


def offer_of(db, product_id: str, platform_id: str):
    return db.execute(
        """SELECT o.url, o.price, o.kind, p.affiliate_params, g.title_ru, g.title_uz, g.title_en
             FROM live_offers o JOIN platforms p ON p.id = o.platform_id JOIN products g ON g.id = o.product_id
            WHERE o.product_id = ? AND o.platform_id = ? ORDER BY o.in_stock DESC, o.price LIMIT 1""",
        (product_id, platform_id),
    ).fetchone()


def record(db, request: Request, product_id: str, platform_id: str, user, price: int, src: str) -> int | None:
    """Номер записанного перехода. Робот и частые переходы с одного адреса не пишутся."""
    agent = request.headers.get("user-agent", "")
    host = request.client.host if request.client else "unknown"
    if not agent or BOT.search(agent) or analytics_limiter.limited(host):
        return None
    with db:
        return db.execute(
            "INSERT INTO outbound_clicks (product_id, platform_id, user_id, price, source) VALUES (?,?,?,?,?)",
            (product_id, platform_id, user["id"] if user else None, price, src if src in SOURCES else ""),
        ).lastrowid


@router.post("/api/go/{product_id}/{platform_id}", status_code=204)
def call(product_id: str, platform_id: str, request: Request, user=Depends(current_user), db=Depends(get_db)):
    """Нажали «Позвонить»: звонок начинает сам телефон, а сервер только считает обращение."""
    row = offer_of(db, product_id, platform_id)
    if not row or row["kind"] != "seller":
        raise HTTPException(404, "Предложение не найдено")
    record(db, request, product_id, platform_id, user, row["price"], "call")
    return Response(status_code=204)


@router.get("/api/go/{product_id}/{platform_id}")
def go(product_id: str, platform_id: str, request: Request, src: str = "", lang: str = "", user=Depends(current_user), db=Depends(get_db)):
    row = offer_of(db, product_id, platform_id)
    # Только настоящие адреса магазинов: заглушки демо-каталога и чужие схемы — нет
    if not row or not re.match(r"^https?://[^/\s]+", row["url"] or ""):
        raise HTTPException(404, "Предложение не найдено")

    # Переход не записался — покупатель всё равно уходит в магазин
    click_id = record(db, request, product_id, platform_id, user, row["price"], src)
    if row["kind"] == "seller":
        target = seller_chat(row["url"], row, lang or (user["lang"] if user else "ru"))
    else:
        target = partner_url(row["url"], row["affiliate_params"], click_id)
    response = RedirectResponse(target, status_code=302)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    return response
