"""Письма «Цена опустилась»: одно на каждую цену, которую назвал человек.

tracked_products.letter: '' — ждать нечего (писем не просили или товар и так не дороже),
'wait' — сейчас дороже, ждём, 'sent' — письмо ушло. Новая цена начинает всё сначала.
"""
from base64 import b64encode
from html import escape
from itertools import groupby
import logging
import secrets
import smtplib

import mailer
from config import SITE_URL
from db import connect
from security import letters_limiter, price_limiter

log = logging.getLogger("uvicorn.error")
CHECK_SECONDS = 600
# Продавец ошибся нулём и тут же исправил — письма быть не должно
HOLD_MINUTES = 30
# Подешевело сразу несколько товаров — одно письмо, а не пять подряд
PAUSE_HOURS = 3
PER_RUN = 20
PER_LETTER = 8

TEXTS = {
    "ru": {"one": "Цена опустилась: {name}", "many": "Подешевели товары, за которыми вы следите", 
           "title": ("Цена опустилась", "Цены опустились"),
           "what": ("Товар стоит столько, сколько вы ждали, или дешевле.", "Эти товары стоят столько, сколько вы ждали, или дешевле."),
            "money": "{} сум", "shop": "{shop}. Вы ждали {target}",
           "open": "Посмотреть товар", "note": "Магазин может изменить цену. О каждой названной цене пишем один раз: чтобы ждать дальше, назовите на сайте новую.",
           "off": "Не присылать письма о ценах"},
    "uz": {"one": "Narx tushdi: {name}", "many": "Siz kuzatayotgan tovarlar arzonlashdi", 
           "title": ("Narx tushdi", "Narxlar tushdi"),
           "what": ("Tovar siz kutgan narxda yoki undan arzon.", "Bu tovarlar siz kutgan narxda yoki undan arzon."),
            "money": "{} so‘m", "shop": "{shop}. Siz kutgan narx: {target}",
           "open": "Tovarni ko‘rish", "note": "Do‘kon narxni o‘zgartirishi mumkin. Har bir narx haqida bir marta yozamiz: yana kutish uchun saytda yangi narx kiriting.",
           "off": "Narxlar haqida xat yuborilmasin"},
    "en": {"one": "Price drop: {name}", "many": "Products you track got cheaper", 
           "title": ("The price dropped", "Prices dropped"),
           "what": ("The product now costs what you were waiting for, or less.", "These products now cost what you were waiting for, or less."),
            "money": "{} UZS", "shop": "{shop}. You were waiting for {target}",
           "open": "View product", "note": "The shop may change the price. We write about each price once: to keep waiting, set a new one on the site.",
           "off": "Stop price emails"},
}
OFF = {
    "ru": {"title": "Письма о ценах", "ask": "Больше не присылать письма, когда товар подешевеет?", "button": "Не присылать",
           "done": "Готово, писем о ценах больше не будет. Включить их снова можно в личном кабинете.", "site": "Открыть ArzonOL"},
    "uz": {"title": "Narxlar haqidagi xatlar", "ask": "Tovar arzonlashganda xat yuborilmasinmi?", "button": "Yuborilmasin",
           "done": "Tayyor, narxlar haqida xat kelmaydi. Ularni shaxsiy kabinetda qayta yoqish mumkin.", "site": "ArzonOL saytini ochish"},
    "en": {"title": "Price emails", "ask": "Stop emails about price drops?", "button": "Stop emails",
           "done": "Done, no more price emails. You can turn them back on in your account.", "site": "Open ArzonOL"},
}
LOGO = "data:image/png;base64," + b64encode(mailer.LOGO).decode()
LOST = "Ссылка не подошла. Письма о ценах можно выключить в личном кабинете."


def arm(db, user_id: int | None = None) -> None:
    """Товар дороже названной цены или его нет — с этой минуты есть чего ждать."""
    db.execute(
        """UPDATE tracked_products SET letter = 'wait'
            WHERE letter = '' AND target_price IS NOT NULL AND (? IS NULL OR user_id = ?)
              AND user_id IN (SELECT id FROM users WHERE price_letters = 1)
              AND NOT EXISTS (SELECT 1 FROM live_offers o
                               WHERE o.product_id = tracked_products.product_id AND o.in_stock = 1
                                 AND o.price <= tracked_products.target_price)""", (user_id, user_id))


def choose(db, user_id: int, on: bool) -> None:
    db.execute("UPDATE users SET price_letters = ? WHERE id = ?", (int(on), user_id))
    if on:
        arm(db, user_id)
    else:
        db.execute("UPDATE tracked_products SET letter = '' WHERE user_id = ? AND letter = 'wait'", (user_id,))


def due(db) -> list:
    return db.execute(
        f"""SELECT tp.id, tp.user_id, tp.target_price, u.email, u.lang, u.letters_key, u.price_letter_at,
                   p.id AS product_id, p.brand, p.title_ru, p.title_uz, p.title_en, p.image, o.price, s.name AS shop
              FROM tracked_products tp JOIN users u ON u.id = tp.user_id JOIN products p ON p.id = tp.product_id
              JOIN live_offers o ON o.id = (SELECT x.id FROM live_offers x
                    WHERE x.product_id = tp.product_id AND x.in_stock = 1 AND x.price <= tp.target_price
                      AND x.updated_at <= datetime('now', '-{HOLD_MINUTES} minutes') ORDER BY x.price, x.id LIMIT 1)
              JOIN platforms s ON s.id = o.platform_id
             WHERE tp.letter = 'wait' AND u.price_letters = 1
               AND (u.price_letter_at IS NULL OR u.price_letter_at <= datetime('now', '-{PAUSE_HOURS} hours'))
             ORDER BY tp.user_id, tp.id""").fetchall()


def compose(items: list, lang: str, key: str) -> tuple[str, str, str]:
    """Тема, текст и оформленный вид письма."""
    words = TEXTS[lang]
    money = lambda amount: words["money"].format(f"{amount:,}".replace(",", "\u00a0")).replace(" ", "\u00a0")
    goods, plain = [], []
    for row in items:
        name = " ".join(f"{row['brand']}, {row['title_' + lang]}".split())
        line = words["shop"].format(shop=row["shop"], target=money(row["target_price"]))
        link = f"{SITE_URL}/{lang}/product/{row['product_id']}"
        photo = row["image"] if row["image"].startswith("http") else f"{SITE_URL}/{row['image'].lstrip('/')}"
        goods.append(mailer.part("price", name=name, price=money(row["price"]), line=line, link=link, photo=photo, open=words["open"]))
        plain.append(f"{name}\n{money(row['price'])}\n{line}\n{link}")
    many = len(items) > 1
    title, what = words["title"][many], words["what"][many]
    subject = words["many"] if many else words["one"].format(name=plain[0].split("\n")[0])
    off = f"{SITE_URL}/api/letters/{key}"
    about = mailer.COMMON[lang]["about"]
    text = "\n\n".join([what, *plain, words["note"], f"{words['off']}: {off}", about]) + "\n"
    note = f'<p class="soft" style="{mailer.NOTE}">{escape(words["note"])}</p>'
    foot = f'{escape(about)}<br><a class="teal" href="{escape(off)}" style="display:inline-block;padding:10px 0;color:#00717a">{escape(words["off"])}</a>'
    return subject, text, mailer.frame(lang, title, what, "".join(goods) + note, foot)


def run(db, stop=None) -> int:
    """Один обход. Отметка ставится до отправки: лучше потерять письмо, чем прислать его дважды."""
    with db:
        arm(db)
    sent = 0
    for user_id, rows in groupby(due(db), key=lambda row: row["user_id"]):
        # Письма с кодами важнее, поэтому у писем о ценах своя доля от общего предела
        if sent == PER_RUN or (stop and stop.is_set()) or price_limiter.limited("all") or letters_limiter.limited("all"):
            break
        rows = list(rows)[:PER_LETTER]
        person = rows[0]
        key = person["letters_key"] or secrets.token_urlsafe(24)
        with db:
            items = [row for row in rows if db.execute(
                "UPDATE tracked_products SET letter = 'sent' WHERE id = ? AND letter = 'wait' AND target_price = ?",
                (row["id"], row["target_price"])).rowcount]
            db.execute("UPDATE users SET letters_key = ?, price_letter_at = datetime('now') WHERE id = ?", (key, user_id))
        if not items:
            continue
        subject, text, html = compose(items, person["lang"], key)
        off = f"<{SITE_URL}/api/letters/{key}>"
        try:
            # Две строки ниже дают в Gmail кнопку «Отписаться» рядом с адресом отправителя
            mailer.send(person["email"], subject, text, html,
                        {"List-Unsubscribe": off, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"})
            sent += 1
        except smtplib.SMTPRecipientsRefused:
            log.error("Письмо о цене не принято: такого адреса нет")
        except OSError as exc:
            log.error("Письма о ценах не отправляются: %s %s", type(exc).__name__, getattr(exc, "smtp_code", ""))
            with db:
                db.executemany("UPDATE tracked_products SET letter = 'wait' WHERE id = ? AND letter = 'sent' AND target_price = ?",
                               [(row["id"], row["target_price"]) for row in items])
                db.execute("UPDATE users SET price_letter_at = ? WHERE id = ?", (person["price_letter_at"], user_id))
            break  # почта недоступна: остальные подождут следующего обхода
    return sent


def watch(stop) -> None:
    while not stop.wait(CHECK_SECONDS):
        db = connect()
        try:
            run(db, stop)
        except Exception as exc:  # обход не должен останавливаться навсегда из-за одного сбоя
            log.error("Обход писем о ценах прервался: %s", type(exc).__name__)
        finally:
            db.close()


def off_page(lang: str, done: bool) -> str:
    words = OFF[lang]
    if done:
        body = f'<a href="{escape(SITE_URL)}/{lang}" style="{mailer.BUTTON}">{escape(words["site"])}</a>'
    else:
        body = f'<form method="post"><button type="submit" style="{mailer.BUTTON}">{escape(words["button"])}</button></form>'
    return mailer.frame(lang, words["title"], words["done" if done else "ask"], body, escape(mailer.COMMON[lang]["about"]), logo=LOGO)


def lost_page() -> str:
    body = f'<a href="{escape(SITE_URL)}/ru/cabinet" style="{mailer.BUTTON}">Открыть ArzonOL</a>'
    return mailer.frame("ru", OFF["ru"]["title"], LOST, body, escape(mailer.COMMON["ru"]["about"]), logo=LOGO)
