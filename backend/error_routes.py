"""Ошибки из браузеров покупателей и их просмотр в админке.

Витрина сообщает о сбоях скриптов сама, без стороннего сервиса: данные
покупателей никуда не уходят. Одинаковые ошибки склеиваются в одну запись со
счётчиком, адреса хранятся без параметров запроса (там бывают поисковые
запросы и метки), записей не больше MAX_ROWS.
"""
import hashlib
import re

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field

from db import get_db
from dependencies import require_admin
from security import errors_limiter

router = APIRouter()

MAX_ROWS = 500
BOT = re.compile(r"bot|crawl|spider|slurp|headless", re.I)


class ClientErrorIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    source: str = Field(default="", max_length=2000)
    stack: str = Field(default="", max_length=8000)
    page: str = Field(default="", max_length=2000)


def strip_query(value: str) -> str:
    """Адрес без домена, ?параметров и #якоря: '/ru/search', '/_app/x.js:10:5'."""
    value = re.split(r"[?#]", value.strip(), maxsplit=1)[0]
    return re.sub(r"^https?://[^/\s]+", "", value)


def clean_stack(stack: str) -> str:
    # В стеке те же адреса скриптов: параметры и домен убираем
    lines = []
    for line in stack.splitlines()[:20]:
        line = re.sub(r"https?://[^/\s)]+", "", line)
        line = re.sub(r"\?[^\s):]*", "", line)
        lines.append(line.rstrip()[:300])
    return "\n".join(lines)


def browser_name(agent: str) -> str:
    """Только семейство браузера и система: полная строка User-Agent не нужна."""
    for pattern, name in (("Edg/", "Edge"), ("OPR/", "Opera"), ("YaBrowser", "Yandex"), ("SamsungBrowser", "Samsung"),
                          ("Firefox/", "Firefox"), ("CriOS|Chrome/", "Chrome"), ("Safari/", "Safari")):
        if re.search(pattern, agent):
            break
    else:
        name = "Other"
    system = next((s for p, s in (("Android", "Android"), ("iPhone|iPad", "iOS"), ("Windows", "Windows"),
                                   ("Mac OS", "macOS"), ("Linux", "Linux")) if re.search(p, agent)), "")
    return f"{name} · {system}" if system else name


@router.post("/api/errors", status_code=204)
def report_error(body: ClientErrorIn, request: Request, db=Depends(get_db)):
    agent = request.headers.get("user-agent", "")
    host = request.client.host if request.client else "unknown"
    # Ответ всегда пустой: страница не должна зависеть от того, записали ли ошибку
    if not agent or BOT.search(agent) or errors_limiter.limited(host):
        return Response(status_code=204)
    message = body.message.strip()[:500]
    source = strip_query(body.source)[:300]
    page = strip_query(body.page)[:300]
    fingerprint = hashlib.sha256(f"{message}\n{source}".encode()).hexdigest()
    with db:
        updated = db.execute(
            """UPDATE client_errors SET count = count + 1, last_seen = datetime('now'), page = ?, browser = ?
               WHERE fingerprint = ?""",
            (page, browser_name(agent), fingerprint),
        ).rowcount
        if not updated and db.execute("SELECT COUNT(*) FROM client_errors").fetchone()[0] < MAX_ROWS:
            db.execute(
                """INSERT INTO client_errors (fingerprint, message, source, stack, page, browser)
                   VALUES (?,?,?,?,?,?) ON CONFLICT(fingerprint) DO UPDATE SET count = count + 1""",
                (fingerprint, message, source, clean_stack(body.stack), page, browser_name(agent)),
            )
    return Response(status_code=204)


@router.get("/api/admin/errors")
def list_errors(admin=Depends(require_admin), db=Depends(get_db)):
    rows = db.execute(
        """SELECT id, message, source, stack, page, browser, count, first_seen, last_seen
           FROM client_errors ORDER BY last_seen DESC, id DESC LIMIT 200"""
    ).fetchall()
    return {"errors": [dict(r) for r in rows]}


@router.delete("/api/admin/errors/{error_id}", status_code=204)
def resolve_error(error_id: int, admin=Depends(require_admin), db=Depends(get_db)):
    """«Исправлено»: запись удаляется; если ошибка повторится, она появится снова."""
    with db:
        db.execute("DELETE FROM client_errors WHERE id = ?", (error_id,))
    return Response(status_code=204)


@router.delete("/api/admin/errors", status_code=204)
def resolve_all(admin=Depends(require_admin), db=Depends(get_db)):
    with db:
        db.execute("DELETE FROM client_errors")
    return Response(status_code=204)
