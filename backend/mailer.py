"""Письма через SMTP: коды для регистрации и нового пароля. Письма о ценах — в price_letters.py.

Настройки — ARZONOL_SMTP_* (их записывает mail_setup.py). Пока они не заданы, почта
выключена: регистрация идёт без кода, а «Забыли пароль?» витрина не предлагает.
"""
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from html import escape
import os
from pathlib import Path
import smtplib
import ssl
from string import Template

import config  # noqa: F401 — читает .env раньше, чем берутся настройки ниже

HOST = os.environ.get("ARZONOL_SMTP_HOST", "").strip()
# 587, а не 465: до Gmail с нашего сервера открыт только он
PORT = int(os.environ.get("ARZONOL_SMTP_PORT") or 587)
USER = os.environ.get("ARZONOL_SMTP_USER", "").strip()
PASSWORD = os.environ.get("ARZONOL_SMTP_PASSWORD", "")
SENDER = os.environ.get("ARZONOL_SMTP_FROM", "").strip() or USER

CODE_MINUTES = 15
TEXT = "{title}: {code}\n\n{what} {valid}.\n\n{secret} {ignore}\n\n{about}\n"
COMMON = {
    "ru": {"valid": "Код действует {minutes} минут", "secret": "Никому не сообщайте этот код.",
           "about": "ArzonOL сравнивает цены на мебель, технику и стройматериалы в Узбекистане"},
    "uz": {"valid": "Kod {minutes} daqiqa amal qiladi", "secret": "Bu kodni hech kimga aytmang.",
           "about": "ArzonOL O‘zbekistonda mebel, texnika va qurilish materiallari narxlarini taqqoslaydi"},
    "en": {"valid": "The code works for {minutes} minutes", "secret": "Never share this code.",
           "about": "ArzonOL compares prices for furniture, appliances and building materials in Uzbekistan"},
}
# Заголовок письма, что сделать с кодом, что делать, если код не просили
LETTERS = {
    "signup": {
        "ru": ("Код для регистрации", "Введите его на ArzonOL, чтобы закончить регистрацию.",
               "Если вы не регистрировались, ничего не делайте: без кода аккаунт не появится."),
        "uz": ("Ro‘yxatdan o‘tish kodi", "Ro‘yxatdan o‘tishni yakunlash uchun uni ArzonOL saytiga kiriting.",
               "Agar ro‘yxatdan o‘tmagan bo‘lsangiz, hech narsa qilmang: kodsiz akkaunt ochilmaydi."),
        "en": ("Your sign-up code", "Enter it on ArzonOL to finish signing up.",
               "If you didn’t sign up, do nothing: no account is created without the code."),
    },
    "reset": {
        "ru": ("Код для нового пароля", "Введите его на ArzonOL и придумайте новый пароль.",
               "Если вы не просили новый пароль, ничего не делайте: прежний продолжит работать."),
        "uz": ("Yangi parol uchun kod", "Uni ArzonOL saytiga kiriting va yangi parol o‘ylab toping.",
               "Agar yangi parol so‘ramagan bo‘lsangiz, hech narsa qilmang: eski parol ishlayveradi."),
        "en": ("Your code for a new password", "Enter it on ArzonOL and choose a new password.",
               "If you didn’t ask for a new password, do nothing: your current one still works."),
    },
}
# Оформление писем. Имени человека в них нет: в него можно вписать что угодно
# и разослать через нас чужим людям
DESIGN = Path(__file__).with_name("letter")
PARTS = {file.stem: Template(file.read_text(encoding="utf-8")) for file in DESIGN.glob("*.html")}
LOGO = (DESIGN / "logo.png").read_bytes()
NOTE = "margin:22px 0 0;font-size:14px;line-height:1.55;color:#4d6569"
BUTTON = ("display:block;width:100%;box-sizing:border-box;padding:15px 20px;border:0;border-radius:999px;background:#00717a;"
          "font-family:inherit;font-size:16px;line-height:1.2;font-weight:700;text-align:center;text-decoration:none;color:#ffffff;cursor:pointer")


def part(file: str, /, **words: str) -> str:
    """Кусок письма: названия товаров и магазинов приходят от людей, поэтому всё экранируется."""
    return PARTS[file].substitute({key: escape(value) for key, value in words.items()})


def frame(lang: str, title: str, what: str, body: str, foot: str, logo: str = "cid:logo") -> str:
    """Рамка письма. body и foot — уже готовая разметка."""
    return PARTS["frame"].substitute(lang=lang, title=escape(title), what=escape(what), body=body, foot=foot, logo=logo)


def enabled() -> bool:
    return bool(HOST and SENDER)


def send(to: str, subject: str, text: str, html: str = "", headers: dict[str, str] | None = None) -> None:
    """Отправляет письмо. Ошибки — OSError (в том числе smtplib.SMTPException)."""
    letter = EmailMessage()
    letter["Subject"], letter["To"] = subject, to
    letter["From"] = formataddr(("ArzonOL", SENDER))
    letter["Date"], letter["Message-ID"] = formatdate(), make_msgid(domain=SENDER.rpartition("@")[2] or None)
    letter["Auto-Submitted"] = "auto-generated"  # автоответчики на такие письма не отвечают
    for name, value in (headers or {}).items():
        letter[name] = value
    letter.set_content(text)
    if html:
        letter.add_alternative(html, subtype="html")
        # Логотип едет внутри письма: картинки по ссылкам почта часто прячет
        letter.get_payload()[1].add_related(LOGO, "image", "png", cid="<logo>")
    if PORT == 465:
        smtp = smtplib.SMTP_SSL(HOST, PORT, timeout=8, context=ssl.create_default_context())
    else:
        smtp = smtplib.SMTP(HOST, PORT, timeout=8)
    with smtp:
        # Без шифрования — только на своей машине: так письма ловят тесты
        if PORT != 465 and HOST not in ("127.0.0.1", "localhost"):
            smtp.starttls(context=ssl.create_default_context())
        if USER:
            smtp.login(USER, PASSWORD)
        smtp.send_message(letter)


def code_letter(code: str, lang: str, purpose: str) -> tuple[str, str, str]:
    """Тема, текст и оформленный вид письма с кодом."""
    title, what, ignore = LETTERS[purpose][lang]
    words = {**COMMON[lang], "title": title, "what": what, "ignore": ignore, "code": code}
    words["valid"] = words["valid"].format(minutes=CODE_MINUTES)
    body = part("code", **{key: words[key] for key in ("code", "valid", "secret", "ignore")})
    return f"{title}: {code}", TEXT.format(**words), frame(lang, title, what, body, escape(words["about"]))


def send_code(to: str, code: str, lang: str, purpose: str) -> None:
    send(to, *code_letter(code, lang, purpose))
