"""Письма через SMTP: коды для регистрации и для нового пароля.

Настройки — ARZONOL_SMTP_* (их записывает mail_setup.py). Пока они не заданы, почта
выключена: регистрация идёт без кода, а «Забыли пароль?» витрина не предлагает.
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
HELLO = {
    "ru": "Здравствуйте!\n\nВаш код: {code}\n\n{what} Код действует {minutes} минут.\n\n{ignore} Никому не сообщайте этот код.\n\nArzonOL",
    "uz": "Assalomu alaykum!\n\nKodingiz: {code}\n\n{what} Kod {minutes} daqiqa amal qiladi.\n\n{ignore} Bu kodni hech kimga aytmang.\n\nArzonOL",
    "en": "Hello!\n\nYour code: {code}\n\n{what} The code works for {minutes} minutes.\n\n{ignore} Never share this code.\n\nArzonOL",
}
# Тема письма, что сделать с кодом, что делать, если код не просили
LETTERS = {
    "signup": {
        "ru": ("Код для регистрации: {code}", "Введите его на ArzonOL, чтобы закончить регистрацию.",
               "Если вы не регистрировались, ничего не делайте: без кода аккаунт не появится."),
        "uz": ("Ro‘yxatdan o‘tish kodi: {code}", "Ro‘yxatdan o‘tishni yakunlash uchun uni ArzonOL saytiga kiriting.",
               "Agar ro‘yxatdan o‘tmagan bo‘lsangiz, hech narsa qilmang: kodsiz akkaunt ochilmaydi."),
        "en": ("Your sign-up code: {code}", "Enter it on ArzonOL to finish signing up.",
               "If you didn’t sign up, do nothing: no account is created without the code."),
    },
    "reset": {
        "ru": ("Код для нового пароля: {code}", "Введите его на ArzonOL и придумайте новый пароль.",
               "Если вы не просили новый пароль, ничего не делайте: прежний продолжит работать."),
        "uz": ("Yangi parol uchun kod: {code}", "Uni ArzonOL saytiga kiriting va yangi parol o‘ylab toping.",
               "Agar yangi parol so‘ramagan bo‘lsangiz, hech narsa qilmang: eski parol ishlayveradi."),
        "en": ("Your code for a new password: {code}", "Enter it on ArzonOL and choose a new password.",
               "If you didn’t ask for a new password, do nothing: your current one still works."),
    },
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


def send_code(to: str, code: str, lang: str, purpose: str) -> None:
    subject, what, ignore = LETTERS[purpose][lang]
    send(to, subject.format(code=code), HELLO[lang].format(code=code, minutes=CODE_MINUTES, what=what, ignore=ignore))
