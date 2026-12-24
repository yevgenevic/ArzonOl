"""Письма через SMTP: код для нового пароля.

Настройки — ARZONOL_SMTP_* (их записывает mail_setup.py). Пока они не заданы, почта
выключена, и витрина не предлагает «Забыли пароль?».
"""
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
import os
import smtplib
import ssl

import config  # noqa: F401 — читает .env раньше, чем берутся настройки ниже

HOST = os.environ.get("ARZONOL_SMTP_HOST", "").strip()
# 587, а не 465: до Gmail с нашего сервера открыт только он
PORT = int(os.environ.get("ARZONOL_SMTP_PORT") or 587)
USER = os.environ.get("ARZONOL_SMTP_USER", "").strip()
PASSWORD = os.environ.get("ARZONOL_SMTP_PASSWORD", "")
SENDER = os.environ.get("ARZONOL_SMTP_FROM", "").strip() or USER

CODE_MINUTES = 15
CODE_LETTER = {
    "ru": ("Код для нового пароля: {code}",
           "Здравствуйте!\n\nВаш код: {code}\n\nВведите его на ArzonOL и придумайте новый пароль. Код действует {minutes} минут.\n\n"
           "Если вы не просили новый пароль, ничего не делайте: прежний продолжит работать. Никому не сообщайте этот код.\n\nArzonOL"),
    "uz": ("Yangi parol uchun kod: {code}",
           "Assalomu alaykum!\n\nKodingiz: {code}\n\nUni ArzonOL saytiga kiriting va yangi parol o‘ylab toping. Kod {minutes} daqiqa amal qiladi.\n\n"
           "Agar yangi parol so‘ramagan bo‘lsangiz, hech narsa qilmang: eski parol ishlayveradi. Bu kodni hech kimga aytmang.\n\nArzonOL"),
    "en": ("Your code for a new password: {code}",
           "Hello!\n\nYour code: {code}\n\nEnter it on ArzonOL and choose a new password. The code works for {minutes} minutes.\n\n"
           "If you didn’t ask for a new password, do nothing: your current one still works. Never share this code.\n\nArzonOL"),
}


def enabled() -> bool:
    return bool(HOST and SENDER)


def send(to: str, subject: str, text: str) -> None:
    """Отправляет письмо. Ошибки — OSError (в том числе smtplib.SMTPException)."""
    letter = EmailMessage()
    letter["Subject"], letter["To"] = subject, to
    letter["From"] = formataddr(("ArzonOL", SENDER))
    letter["Date"], letter["Message-ID"] = formatdate(), make_msgid(domain=SENDER.rpartition("@")[2] or None)
    letter["Auto-Submitted"] = "auto-generated"  # автоответчики на такие письма не отвечают
    letter.set_content(text)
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


def send_code(to: str, code: str, lang: str) -> None:
    subject, text = CODE_LETTER[lang]
    send(to, subject.format(code=code), text.format(code=code, minutes=CODE_MINUTES))
