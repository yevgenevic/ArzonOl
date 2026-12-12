"""Safely upsert the demo catalogue without deleting users or their activity.

The fixture is server-only. Existing products, integration settings and history
remain intact; rerunning this command adds missing data and updates descriptions.
"""
import json
from pathlib import Path
from urllib.parse import quote_plus
from db import DB_PATH, connect, init_db

# Демо-предложения ведут на поиск товара в настоящем магазине, чтобы переход,
# учёт клика и партнёрская метка работали на демо-каталоге. Поиск проверен у
# Olcha, Asaxiy и Idea; у Uzum формат общеизвестный; Texnomart и Mediapark не
# отдают поиск по адресу, поэтому ведут на главную. ZoodMall и Elmakon сейчас
# недоступны: у них остаётся заглушка «#demo».
SHOP_SEARCH = {
    'uzum': 'https://uzum.uz/ru/search?query={q}',
    'olcha': 'https://olcha.uz/ru/search?q={q}',
    'asaxiy': 'https://asaxiy.uz/ru/product?key={q}',
    'idea': 'https://idea.uz/search?q={q}',
    'texnomart': 'https://texnomart.uz/ru/',
    'mediapark': 'https://mediapark.uz/',
}

DEMO_QUERY = {
    'f01': 'угловой диван', 'f02': 'кровать двуспальная', 'f03': 'шкаф-купе',
    'f04': 'обеденный стол', 'f05': 'офисное кресло', 'f06': 'комод',
    'f07': 'кухонный гарнитур', 'f08': 'стеллаж', 'f09': 'тумба под телевизор',
    'f10': 'ортопедический матрас', 'f11': 'стулья', 'f12': 'прихожая',
    't01': 'холодильник side-by-side', 't02': 'стиральная машина 7 кг',
    't03': 'кондиционер инверторный', 't04': 'телевизор 55', 't05': 'микроволновая печь',
    't06': 'пылесос', 't07': 'духовой шкаф', 't08': 'посудомоечная машина',
    't09': 'робот-пылесос', 't10': 'водонагреватель 80 л', 't11': 'кофемашина',
    't12': 'индукционная варочная панель', 'q01': 'керамогранит', 'q02': 'цемент м400',
    'q03': 'водоэмульсионная краска', 'q04': 'ламинат', 'q05': 'гипсокартон',
    'q06': 'профиль cd', 'q07': 'минвата', 'q08': 'смеситель для кухни',
    'q09': 'облицовочный кирпич', 'q10': 'обои виниловые', 'q11': 'настенная плитка',
    'q12': 'затирка для швов',
}


def demo_url(platform, product):
    template = SHOP_SEARCH.get(platform)
    if not template:
        return '#demo'
    # Бренды и модели демо-каталога выдуманные: ищем по виду товара, иначе
    # магазин покажет «ничего не найдено»
    query = DEMO_QUERY.get(product['id'], product['title']['ru'])
    return template.format(q=quote_plus(query))


def seed():
    init_db()
    data = json.loads((Path(__file__).parent / 'data' / 'demo_catalog.json').read_text())
    conn = connect()
    try:
        with conn:
            for i, c in enumerate(data['CATEGORIES']):
                conn.execute('''INSERT INTO categories
                    (id,icon,glyph,label_ru,label_uz,label_en,hint_ru,hint_uz,hint_en,position)
                    VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
                    icon=excluded.icon,glyph=excluded.glyph,label_ru=excluded.label_ru,
                    label_uz=excluded.label_uz,label_en=excluded.label_en,hint_ru=excluded.hint_ru,
                    hint_uz=excluded.hint_uz,hint_en=excluded.hint_en,position=excluded.position''',
                    (c['id'],c['icon'],c.get('glyph',''),*[c['label'][k] for k in ('ru','uz','en')],
                     *[c['hint'][k] for k in ('ru','uz','en')],i))
            for p in data['PLATFORMS']:
                conn.execute('''INSERT INTO platforms (id,name,color,site_url) VALUES (?,?,?,?)
                    ON CONFLICT(id) DO NOTHING''',(p['id'],p['name'],p['color'],p.get('url','')))
            for r in data['REGIONS']:
                conn.execute('''INSERT INTO regions (id,name_ru,name_uz,name_en,delivery_bonus)
                    VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING''',
                    (r['id'],*[r['name'][k] for k in ('ru','uz','en')],r.get('offset',0)))
            for p in data['PRODUCTS']:
                conn.execute('''INSERT INTO products
                    (id,category_id,brand,title_ru,title_uz,title_en,rating,reviews,sold,image)
                    VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
                    category_id=excluded.category_id,brand=excluded.brand,title_ru=excluded.title_ru,
                    title_uz=excluded.title_uz,title_en=excluded.title_en,image=excluded.image''',
                    (p['id'],p['cat'],p['brand'],*[p['title'][k] for k in ('ru','uz','en')],
                     p['rating'],p['reviews'],p['sold'],p['image']))
                for pos,path in enumerate(p.get('thumbs',[])):
                    conn.execute('''INSERT INTO product_images (product_id,path,position)
                        SELECT ?,?,? WHERE NOT EXISTS
                        (SELECT 1 FROM product_images WHERE product_id=? AND path=?)''',
                        (p['id'],path,pos,p['id'],path))
                for o in p['offers']:
                    url = o['url'] if o.get('url', '#demo') != '#demo' else demo_url(o['platform'], p)
                    conn.execute('''INSERT INTO offers (product_id,platform_id,price,in_stock,delivery,url)
                        SELECT ?,?,?,?,?,? WHERE NOT EXISTS
                        (SELECT 1 FROM offers WHERE product_id=? AND platform_id=?)''',
                        (p['id'],o['platform'],o['price'],int(o['inStock']),o['delivery'],url,p['id'],o['platform']))
                    # В уже залитой базе меняем только заглушки, ссылки из админки не трогаем
                    conn.execute("UPDATE offers SET url=? WHERE product_id=? AND platform_id=? AND url='#demo'",
                                 (url,p['id'],o['platform']))
            # Описания и характеристики: заливаются один раз, правки в базе не затираются
            details = json.loads((Path(__file__).parent / 'data' / 'demo_details.json').read_text())
            labels = details['labels']
            for pid, d in details['products'].items():
                specs = [{'label': labels[key], 'value': value} for key, value in d['specs']]
                conn.execute('''INSERT INTO product_details (product_id,description_ru,description_uz,description_en,specs)
                    VALUES (?,?,?,?,?) ON CONFLICT(product_id) DO NOTHING''',
                    (pid,*[d['description'][k] for k in ('ru','uz','en')],json.dumps(specs,ensure_ascii=False)))
            for h in data['history']:
                for pt in h['points']:
                    conn.execute('''INSERT INTO price_history (product_id,period,price) VALUES (?,?,?)
                        ON CONFLICT(product_id,period) DO NOTHING''',(h['id'],pt['date'],pt['price']))
        print('Demo catalogue ready:', DB_PATH)
    finally:
        conn.close()


if __name__ == '__main__':
    seed()
