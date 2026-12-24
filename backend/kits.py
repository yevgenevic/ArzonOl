"""Подбор комплекта под задачу и бюджет, без модели.

Запрос разбирается на комнату («кухня»), вид товаров («ремонт», «мебель») и сами
товары («диван»). По ним составляется список мест в комплекте, и на каждое место
берётся один товар по самой низкой цене. Раньше комплект добирался самыми дешёвыми
товарами той же категории, и к «технике для кухни» попадал мешок цемента.
"""
from itertools import combinations
import re

DEFAULT_BUDGET = 15_000_000
KIT_SIZE = 4

STOPWORDS = {
    "для", "под", "нужен", "нужна", "нужно", "нужны", "хочу", "мне", "это", "или", "все", "весь", "вся",
    "чтобы", "надо", "ключ", "комплект", "набор", "собрать", "собери", "купить", "недорого", "новая", "новую",
    "uchun", "kerak", "menga", "bor", "yoki", "hamma", "boshqa", "to'plam", "yangi",
    "the", "for", "and", "need", "want", "with", "some", "all", "kit", "set", "buy", "new",
}

# Места в комплекте — начала слов из русского названия, по порядку важности.
# main — что нужно в комнату, если вид товаров не назван
ROOMS = [
    {"words": ("кухн", "кухон", "oshxona", "kitchen"),
     "main": ("духов", "варочн", "посудомо", "микроволн", "холодильник", "смеситель"),
     "texnika": ("духов", "варочн", "посудомо", "микроволн", "холодильник", "смеситель", "кофемашин"),
     "mebel": ("кухонн", "обеденн", "стул"),
     "qurilish": ("плитк", "краск", "ламинат", "смеситель", "затирк")},
    {"words": ("спальн", "yotoqxona", "yotoq", "bedroom"),
     "main": ("кроват", "матрас", "шкаф", "комод", "кондиционер"),
     "texnika": ("кондиционер", "телевизор", "пылесос"),
     "mebel": ("кроват", "матрас", "шкаф", "комод"),
     "qurilish": ("ламинат", "обои", "краск", "утеплител", "гипсокартон")},
    {"words": ("гостин", "зал", "mehmonxona", "living", "lounge"),
     "main": ("диван", "телевизор", "тумб", "стеллаж", "комод"),
     "texnika": ("телевизор", "кондиционер", "робот", "пылесос"),
     "mebel": ("диван", "тумб", "стеллаж", "комод"),
     "qurilish": ("ламинат", "обои", "краск", "гипсокартон")},
    {"words": ("ванн", "санузл", "туалет", "vanna", "hammom", "bathroom", "toilet"),
     "main": ("плитк", "керамогранит", "затирк", "водонагревател"),
     "texnika": ("водонагревател", "стиральн"),
     "mebel": (),
     "qurilish": ("плитк", "керамогранит", "затирк", "гипсокартон")},
    {"words": ("прихож", "коридор", "dahliz", "yo'lak", "hallway", "corridor"),
     "main": ("прихож", "керамогранит", "обои", "краск"),
     "texnika": (),
     "mebel": ("прихож", "шкаф", "комод"),
     "qurilish": ("керамогранит", "обои", "краск")},
    {"words": ("офис", "кабинет", "ofis", "kabinet", "office"),
     "main": ("кресл", "стеллаж", "кондиционер"),
     "texnika": ("кондиционер",),
     "mebel": ("кресл", "стеллаж", "комод"),
     "qurilish": ("ламинат", "краск", "обои")},
]

# Вид товаров по словам запроса и что в него входит, если комната не названа
KINDS = {
    "texnika": (("техник", "электро", "texnik", "applianc"),
                ("холодильник", "стиральн", "телевизор", "кондиционер", "микроволн", "пылесос")),
    "mebel": (("мебел", "mebel", "furnitur"),
              ("диван", "кроват", "шкаф", "обеденн", "стул", "комод")),
    "qurilish": (("ремонт", "отделк", "строит", "стройк", "стройматер", "ta'mir", "remont", "qurilish", "renovat", "repair", "building"),
                 ("ламинат", "краск", "обои", "плитк", "гипсокартон", "затирк")),
}


# «Плита» — это варочная панель, а по началу слова нашлась бы «плитка»
SYNONYMS = {"плит": "варочн"}


def words_of(text: str) -> list[str]:
    text = re.sub(r"[‘’`ʻʼ]", "'", text.lower().replace("ё", "е"))
    return re.findall(r"[\w']+", text)


def stem(word: str) -> str:
    """«диваны», «дивана» и «диван» — одно слово: срезаем окончание."""
    return re.sub(r"(ами|ями|ого|ему|ыми|ими|ый|ий|ой|ая|яя|ое|ее|ые|ие|ую|юю|ов|ев|ей|ам|ям|ах|ях|ом|ем|[аеиоуыэюяьй])$", "", word) \
        if len(word) > 4 else word


def kind_words(title_ru: str, title_uz: str) -> list[str]:
    """Слова о самом товаре: «тумба» из «тумба под телевизор», «jo'mrak» из «oshxona uchun jo'mrak»."""
    ru = re.split(r"\s(?:под|для|с|со|на|без|из)\s", title_ru, maxsplit=1)[0]
    uz = re.split(r"\s(?:osti|uchun)\s", title_uz, maxsplit=1)[-1]
    return words_of(f"{ru} {uz}")


def load_items(db) -> list[dict]:
    """Товары, которые сейчас есть в наличии, с самой низкой и самой высокой ценой."""
    rows = db.execute("SELECT product_id, platform_id, price FROM live_offers WHERE in_stock = 1 ORDER BY price").fetchall()
    offers: dict[str, list] = {}
    for r in rows:
        offers.setdefault(r["product_id"], []).append(r)
    items = []
    for r in db.execute("SELECT * FROM products"):
        own = offers.get(r["id"])
        if own:
            items.append({
                "id": r["id"], "cat": r["category_id"], "brand": r["brand"], "image": r["image"], "rating": r["rating"],
                "title": {lang: r[f"title_{lang}"] for lang in ("ru", "uz", "en")},
                "words": words_of(" ".join((r["title_ru"], r["title_uz"], r["title_en"], r["brand"]))),
                "kind": kind_words(r["title_ru"], r["title_uz"]),
                "price": own[0]["price"], "max_price": own[-1]["price"], "platform": own[0]["platform_id"],
            })
    return items


def _starts(words: list[str], prefixes) -> bool:
    """Есть ли слово с таким началом. Короткое («зал») сверяется целиком: иначе подошла бы «заливка»."""
    return any(w.startswith(p) if len(p) > 3 else stem(w) == p or w[:-1] == p for w in words for p in prefixes)


def _slots(rooms: list[dict], kinds: list[str]) -> list[str]:
    """Места в комплекте для названных комнат и видов товаров."""
    if not rooms:
        return [s for kind in kinds for s in KINDS[kind][1]]
    named = [s for room in rooms for kind in kinds for s in room[kind]]
    return named or [s for room in rooms for s in room["main"]]


def pick_kit(items: list[dict], query: str, budget: int | None = None, category_id: str | None = None) -> list[dict]:
    """До четырёх разных по назначению товаров, которые вместе укладываются в бюджет."""
    limit = budget if budget and budget > 0 else DEFAULT_BUDGET
    if category_id:
        items = [it for it in items if it["cat"] == category_id]
    words = words_of(query)
    rooms = [room for room in ROOMS if _starts(words, room["words"])]
    kinds = [kind for kind, (names, _) in KINDS.items() if _starts(words, names)]
    known = [p for room in rooms for p in room["words"]] + [p for kind in kinds for p in KINDS[kind][0]]

    # Товары, названные прямо: «диван», «Samsung». Слова о комнате и виде товаров уже учтены
    asked = [SYNONYMS.get(stem(w), stem(w)) for w in words
             if len(w) > 2 and w not in STOPWORDS and not _starts([w], known)]
    picked, used = [], set()

    def cheapest(prefix: str) -> dict | None:
        free = [it for it in items if it["id"] not in used]
        found = [it for it in free if _starts(it["kind"], (prefix,))] or [it for it in free if _starts(it["words"], (prefix,))]
        return min(found, key=lambda it: it["price"], default=None)

    def fill(prefixes: list[str], room_left: int) -> None:
        """Лучшее сочетание товаров на эти места: больше важных мест, потом дешевле.
        Первое место — главное (в гостиной диван), ради него можно взять на товар меньше."""
        nonlocal limit
        options = []
        prefixes = prefixes[:10]
        for place, prefix in enumerate(prefixes):
            item = cheapest(prefix)
            if item and item["price"] <= limit:
                used.add(item["id"])
                options.append((item, len(prefixes) * 4 if place == 0 else len(prefixes) * 2 - place))
        best, best_key = (), (0, 0)
        for size in range(1, min(room_left, len(options)) + 1):
            for combo in combinations(range(len(options)), size):
                total = sum(options[i][0]["price"] for i in combo)
                if total > limit:
                    continue
                key = (sum(options[i][1] for i in combo), -total)
                if not best or key > best_key:
                    best, best_key = combo, key
        for i in best:
            picked.append(options[i][0])
            limit -= options[i][0]["price"]

    fill(asked, KIT_SIZE)
    if asked and not picked and not rooms and not kinds:
        return []  # того, что просили, нет или оно дороже бюджета: чужой комплект не предлагаем
    if picked and not rooms and not kinds:
        # Один товар ещё не комплект: добавляем то, что стоит с ним в одной комнате
        rooms = [room for room in ROOMS if _starts(picked[0]["kind"], room["main"])][:1]
    if (rooms or kinds) and len(picked) < KIT_SIZE:
        fill(_slots(rooms, kinds), KIT_SIZE - len(picked))
    return picked
