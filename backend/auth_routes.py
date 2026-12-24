"""auth routes for the demo application."""
import logging
import secrets
import sqlite3
from fastapi import APIRouter, Depends, HTTPException, Request, Response
import auth
import mailer
from config import SESSION_COOKIE
from db import get_db
from dependencies import check_auth_limit, ensure_region, require_user, set_session, user_dict
from schemas import ForgotIn, LoginIn, RegisterIn, ResetIn
from security import code_limiter, letters_limiter, sender_limiter

router = APIRouter()
log = logging.getLogger("uvicorn.error")
# Шесть цифр подбираются быстро, поэтому попыток на один код мало
CODE_ATTEMPTS = 5


def allow_letter(request, email):
    sender = request.client.host if request.client else "unknown"
    if code_limiter.limited(email) or sender_limiter.limited(sender) or letters_limiter.limited("all"):
        raise HTTPException(429, "Слишком много писем. Повторите позже.")


def new_code() -> tuple[str, str, str]:
    """Код, его хеш и срок для datetime('now', ?)."""
    code = f"{secrets.randbelow(10 ** 6):06d}"
    return code, auth.hash_password(code), f"+{mailer.CODE_MINUTES} minutes"


def send_code(email, code, lang, purpose):
    try:
        mailer.send_code(email, code, lang, purpose)
    except OSError as exc:
        # Только вид ошибки: в её тексте бывает адрес человека
        log.error("Письмо с кодом не отправилось: %s %s", type(exc).__name__, getattr(exc, "smtp_code", ""))
        raise HTTPException(502, "Письмо не отправилось") from exc


def wrong_code():
    return HTTPException(400, "Код не подошёл или устарел")


def check_code(db, table, column, owner, code) -> str:
    """Сверяет код и возвращает его хеш, чтобы потом погасить именно этот код."""
    # Попытка списывается до сверки, иначе одновременные запросы получили бы лишние
    with db:
        allowed = db.execute(
            f"UPDATE {table} SET attempts = attempts + 1 WHERE {column} = ? AND attempts < ? AND expires_at > datetime('now')",
            (owner, CODE_ATTEMPTS),
        ).rowcount
    row = db.execute(f"SELECT code_hash FROM {table} WHERE {column} = ?", (owner,)).fetchone()
    if not allowed or not row or not auth.verify_password(code, row["code_hash"]):
        raise wrong_code()
    return row["code_hash"]


def spend_code(db, table, column, owner, code_hash):
    """Код одноразовый: из двух одновременных запросов пройдёт один."""
    if not db.execute(f"DELETE FROM {table} WHERE {column} = ? AND code_hash = ?", (owner, code_hash)).rowcount:
        raise wrong_code()


@router.post("/api/auth/register")
def register(body: RegisterIn, request: Request, response: Response, db=Depends(get_db)):
    """Первый запрос шлёт код на почту, второй — с кодом — создаёт аккаунт и входит.

    Почта на сервере не настроена — аккаунт создаётся сразу.
    """
    check_auth_limit(request)
    ensure_region(db, body.region)
    email = body.email.lower()
    if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        raise HTTPException(409, "Этот email уже зарегистрирован")

    confirm = mailer.enabled()
    if confirm and not body.code:
        allow_letter(request, email)
        code, code_hash, lifetime = new_code()
        with db:
            db.execute("DELETE FROM signup_codes WHERE expires_at <= datetime('now')")
            db.execute("INSERT OR REPLACE INTO signup_codes (email, code_hash, expires_at) VALUES (?, ?, datetime('now', ?))",
                       (email, code_hash, lifetime))
        send_code(email, code, body.lang, "signup")
        return {"confirm": True}

    code_hash = check_code(db, "signup_codes", "email", email, body.code) if confirm else None
    password_hash = auth.hash_password(body.password)
    try:
        with db:
            if confirm:
                spend_code(db, "signup_codes", "email", email, code_hash)
            cur = db.execute(
                "INSERT INTO users (email, password_hash, name, region, lang) VALUES (?,?,?,?,?)",
                (email, password_hash, body.name, body.region, body.lang),
            )
    except sqlite3.IntegrityError as exc:
        raise HTTPException(409, "Этот email уже зарегистрирован") from exc
    user = db.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    set_session(response, request, db, user["id"])
    return {"user": user_dict(user)}


@router.post("/api/auth/login")
def login(body: LoginIn, request: Request, response: Response, db=Depends(get_db)):
    check_auth_limit(request)
    user = db.execute("SELECT * FROM users WHERE email = ?", (body.email.lower(),)).fetchone()
    # Одинаковый ответ на неверный email и неверный пароль — не подсказываем,
    # какие адреса зарегистрированы
    if not user or not auth.verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Неверный email или пароль")
    set_session(response, request, db, user["id"])
    return {"user": user_dict(user)}


@router.post("/api/auth/forgot")
def forgot(body: ForgotIn, request: Request, db=Depends(get_db)):
    """Шлёт код на почту. Ответ одинаковый, есть такой аккаунт или нет."""
    check_auth_limit(request)
    if not mailer.enabled():
        raise HTTPException(503, "Почта не настроена")
    email = body.email.lower()
    allow_letter(request, email)
    user = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if user:
        code, code_hash, lifetime = new_code()
        with db:
            db.execute("INSERT OR REPLACE INTO password_resets (user_id, code_hash, expires_at) VALUES (?, ?, datetime('now', ?))",
                       (user["id"], code_hash, lifetime))
        send_code(email, code, body.lang, "reset")
    return {"ok": True}


@router.post("/api/auth/reset")
def reset(body: ResetIn, request: Request, response: Response, db=Depends(get_db)):
    """Новый пароль по коду из письма; сразу и вход."""
    check_auth_limit(request)
    user = db.execute("SELECT * FROM users WHERE email = ?", (body.email.lower(),)).fetchone()
    if not user:
        raise wrong_code()
    code_hash = check_code(db, "password_resets", "user_id", user["id"], body.code)
    password_hash = auth.hash_password(body.password)
    with db:
        spend_code(db, "password_resets", "user_id", user["id"], code_hash)
        db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user["id"]))
        # Пароль могли узнать: все прежние входы закрываются
        db.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    set_session(response, request, db, user["id"])
    return {"user": user_dict(user)}


@router.post("/api/auth/logout")
def logout(request: Request, response: Response, db=Depends(get_db)):
    with db:
        db.execute("DELETE FROM sessions WHERE token = ?", (request.cookies.get(SESSION_COOKIE, ""),))
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@router.get("/api/auth/me")
def me(user=Depends(require_user)):
    return {"user": user_dict(user)}
