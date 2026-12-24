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
from security import code_limiter

router = APIRouter()
log = logging.getLogger("uvicorn.error")
# Шесть цифр подбираются быстро, поэтому попыток на один код мало
CODE_ATTEMPTS = 5

@router.post("/api/auth/register")
def register(body: RegisterIn, request: Request, response: Response, db=Depends(get_db)):
    check_auth_limit(request)
    ensure_region(db, body.region)
    exists = db.execute("SELECT 1 FROM users WHERE email = ?", (body.email.lower(),)).fetchone()
    if exists:
        raise HTTPException(409, "Этот email уже зарегистрирован")

    try:
        with db:
            cur = db.execute(
                "INSERT INTO users (email, password_hash, name, region, lang) VALUES (?,?,?,?,?)",
                (body.email.lower(), auth.hash_password(body.password), body.name, body.region, body.lang),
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
    if code_limiter.limited(email):
        raise HTTPException(429, "Слишком много писем на этот адрес. Повторите позже.")
    user = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if user:
        code = f"{secrets.randbelow(10 ** 6):06d}"
        code_hash = auth.hash_password(code)
        with db:
            db.execute(
                "INSERT OR REPLACE INTO password_resets (user_id, code_hash, expires_at) VALUES (?, ?, datetime('now', ?))",
                (user["id"], code_hash, f"+{mailer.CODE_MINUTES} minutes"),
            )
        try:
            mailer.send_code(email, code, body.lang)
        except OSError as exc:
            # Только вид ошибки: в её тексте бывает адрес человека
            log.error("Письмо с кодом не отправилось: %s %s", type(exc).__name__, getattr(exc, "smtp_code", ""))
            raise HTTPException(502, "Письмо не отправилось") from exc
    return {"ok": True}


@router.post("/api/auth/reset")
def reset(body: ResetIn, request: Request, response: Response, db=Depends(get_db)):
    """Новый пароль по коду из письма; сразу и вход."""
    check_auth_limit(request)
    wrong = HTTPException(400, "Код не подошёл или устарел")
    user = db.execute("SELECT * FROM users WHERE email = ?", (body.email.lower(),)).fetchone()
    if not user:
        raise wrong
    # Попытка списывается до сверки, иначе одновременные запросы получили бы лишние
    with db:
        allowed = db.execute(
            "UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = ? AND attempts < ? AND expires_at > datetime('now')",
            (user["id"], CODE_ATTEMPTS),
        ).rowcount
    row = db.execute("SELECT code_hash FROM password_resets WHERE user_id = ?", (user["id"],)).fetchone()
    if not allowed or not row or not auth.verify_password(body.code, row["code_hash"]):
        raise wrong
    password_hash = auth.hash_password(body.password)
    with db:
        # Код одноразовый: из двух одновременных запросов пройдёт один
        if not db.execute("DELETE FROM password_resets WHERE user_id = ? AND code_hash = ?", (user["id"], row["code_hash"])).rowcount:
            raise wrong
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
