"""Regression tests against a real server and a disposable SQLite database."""
import base64
from contextlib import closing
import concurrent.futures
import email
import email.policy
import http.cookies
import json
import os
import re
from pathlib import Path
import socket
import socketserver
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse, urllib.request

ROOT = Path(__file__).resolve().parents[1]


def start_server(env, log_path):
    """Поднимает uvicorn на свободном порту и ждёт, пока он ответит."""
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    base = f'http://127.0.0.1:{port}'
    with open(log_path, 'w') as log:
        proc = subprocess.Popen([sys.executable, '-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', str(port)], cwd=ROOT/'backend', env=env, stdout=log, stderr=log)
    for _ in range(100):
        try:
            with urllib.request.urlopen(base + '/api/health', timeout=10) as response:
                if response.status == 200:
                    return proc, base
        except (urllib.error.URLError, ConnectionError):
            time.sleep(.05)
    proc.terminate(); proc.wait()
    raise RuntimeError(Path(log_path).read_text())


class MailBox(socketserver.ThreadingTCPServer):
    """Почтовый сервер для тестов: письма никуда не уходят, а складываются в letters."""
    daemon_threads = True

    class Handler(socketserver.StreamRequestHandler):
        def handle(self):
            say = lambda text: self.wfile.write(text.encode() + b'\r\n')
            say('220 test')
            to = ''
            while line := self.rfile.readline().decode().strip():
                word = line.split(' ')[0].upper()
                if word == 'RCPT':
                    to = re.search(r'<(.+?)>', line).group(1)
                    if self.server.broken:
                        say('550 no')
                        continue
                if word == 'DATA':
                    say('354 go')
                    raw = b''
                    while (part := self.rfile.readline()) != b'.\r\n':
                        raw += part
                    self.server.letters.append((to, email.message_from_bytes(raw, policy=email.policy.default)))
                say('221 bye' if word == 'QUIT' else '250 ok')
                if word == 'QUIT':
                    return

    def __init__(self):
        super().__init__(('127.0.0.1', 0), self.Handler)
        self.letters, self.broken = [], False
        threading.Thread(target=self.serve_forever, daemon=True).start()


def words_of(letter):
    """Текст письма без оформления."""
    return letter.get_body(('plain',)).get_content()


class MailCase(unittest.TestCase):
    """Сервер с подключённой почтой."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(prefix='arzonol-mail-')
        cls.db = Path(cls.tmp.name) / 'test.db'
        cls.box = MailBox()
        cls.env = {**os.environ, 'ARZONOL_LOAD_ENV': '0', 'ARZONOL_DB_PATH': str(cls.db), 'OPENROUTER_API_KEY': '',
                   'ARZONOL_SMTP_HOST': '127.0.0.1', 'ARZONOL_SMTP_PORT': str(cls.box.server_address[1]),
                   'ARZONOL_SMTP_USER': '', 'ARZONOL_SMTP_FROM': 'shop@example.com'}
        subprocess.run([sys.executable, 'seed.py'], cwd=ROOT/'backend', env=cls.env, check=True, stdout=subprocess.DEVNULL)
        cls.log = Path(cls.tmp.name) / 'server.log'
        cls.proc, cls.base = start_server(cls.env, cls.log)

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate(); cls.proc.wait(timeout=10)
        cls.box.shutdown(); cls.box.server_close()
        cls.tmp.cleanup()

    def setUp(self):
        self.box.letters.clear()
        self.box.broken = False

    def ask(self, path, body=None, cookie=None):
        # Каждый запрос — «с нового адреса»: общий предел попыток проверяет test_z_auth_rate_limit
        ip = {'X-Forwarded-For': '10.' + '.'.join(str(b % 254 + 1) for b in os.urandom(3))}
        return APIRegressionTests.request.__func__(self, path, body, cookie, headers=ip)

    def change(self, sql, *args):
        with closing(sqlite3.connect(self.db, timeout=10)) as conn, conn:
            conn.execute(sql, args)

    def person(self, name, password='OldPassword1'):
        address = f'{name}@example.com'
        status, _, headers = self.sign_up(address, self.signup_code(address), password)
        self.assertEqual(status, 200)
        return address, headers['Set-Cookie'].split(';')[0]

    def sign_up(self, address, code=None, password='OldPassword1', **extra):
        return self.ask('/api/auth/register', {'email': address, 'password': password, 'code': code, **extra})

    def signup_code(self, address, **extra):
        status, body, headers = self.sign_up(address, **extra)
        self.assertEqual((status, body, headers['Set-Cookie']), (200, {'confirm': True}, None))
        to, letter = self.box.letters[-1]
        self.assertEqual(to, address)
        return re.search(r'\b\d{6}\b', words_of(letter)).group()

    def code_for(self, address, lang='ru'):
        self.assertEqual(self.ask('/api/auth/forgot', {'email': address, 'lang': lang})[:2], (200, {'ok': True}))
        to, letter = self.box.letters[-1]
        self.assertEqual(to, address)
        return re.search(r'\b\d{6}\b', words_of(letter)).group()

    def reset(self, address, code, password='NewPassword1'):
        return self.ask('/api/auth/reset', {'email': address, 'code': code, 'password': password})

    def rows(self, sql, *args):
        with closing(sqlite3.connect(self.db)) as conn:
            return conn.execute(sql, args).fetchall()


class MailCodeTests(MailCase):
    """Коды из писем: регистрация и забытый пароль."""

    def test_account_appears_only_with_the_code_from_the_letter(self):
        address = 'signup@example.com'
        code = self.signup_code(address, name='Алишер')
        self.assertEqual(self.rows('SELECT 1 FROM users WHERE email = ?', address), [])
        self.assertEqual(self.ask('/api/auth/login', {'email': address, 'password': 'OldPassword1'})[0], 401)
        self.assertEqual(self.sign_up(address, f'{(int(code) + 1) % 10**6:06d}')[0], 400)
        status, body, headers = self.sign_up(address, code, name='Алишер')
        self.assertEqual((status, body['user']['email'], body['user']['name']), (200, address, 'Алишер'))
        self.assertEqual(self.ask('/api/auth/me', cookie=headers['Set-Cookie'].split(';')[0])[0], 200)
        # Код погашен, а почта занята
        self.assertEqual(self.rows('SELECT 1 FROM signup_codes WHERE email = ?', address), [])
        self.assertEqual(self.sign_up(address)[0], 409)
        self.assertEqual(len(self.box.letters), 1)

    def test_a_stranger_cannot_slip_in_their_password(self):
        address = 'victim@example.com'
        self.signup_code(address, password='VictimPass1')
        # Посторонний начал регистрацию на ту же почту: хозяин вводит код из последнего письма
        code = self.signup_code(address, password='Stranger1')
        self.assertEqual(self.sign_up(address, code, 'VictimPass1')[0], 200)
        self.assertEqual(self.ask('/api/auth/login', {'email': address, 'password': 'Stranger1'})[0], 401)
        self.assertEqual(self.ask('/api/auth/login', {'email': address, 'password': 'VictimPass1'})[0], 200)

    def test_signup_code_dies_after_five_tries_or_fifteen_minutes(self):
        address = 'tries@example.com'
        code = self.signup_code(address)
        for _ in range(5):
            self.assertEqual(self.sign_up(address, f'{(int(code) + 1) % 10**6:06d}')[0], 400)
        self.assertEqual(self.sign_up(address, code)[0], 400)
        code = self.signup_code(address)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            self.assertAlmostEqual(conn.execute("SELECT (julianday(expires_at) - julianday('now')) * 1440 FROM signup_codes WHERE email = ?", (address,)).fetchone()[0], 15, delta=0.5)
            conn.execute("UPDATE signup_codes SET expires_at = datetime('now', '-1 second')")
        self.assertEqual(self.sign_up(address, code)[0], 400)
        # Просроченные коды с адресами не копятся
        self.signup_code('next@example.com')
        self.assertEqual(self.rows('SELECT email FROM signup_codes'), [('next@example.com',)])

    def test_parallel_confirmations_make_one_account(self):
        address = 'double@example.com'
        code = self.signup_code(address)
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            statuses = list(pool.map(lambda _: self.sign_up(address, code)[0], range(5)))
        self.assertEqual(statuses.count(200), 1, statuses)
        self.assertTrue(set(statuses) <= {200, 400, 409}, statuses)
        self.assertEqual(self.rows('SELECT count(*) FROM users WHERE email = ?', address), [(1,)])

    def test_signup_letter_is_about_signing_up(self):
        for lang, words in (('ru', 'закончить регистрацию'), ('uz', 'Ro‘yxatdan o‘tishni'), ('en', 'finish signing up')):
            code = self.signup_code(f'letter-{lang}@example.com', lang=lang)
            self.assertIn(words, words_of(self.box.letters[-1][1]))
            self.assertIn(code, self.box.letters[-1][1]['Subject'])

    def test_designed_letter_carries_the_code_and_its_own_logo(self):
        for lang in ('ru', 'uz', 'en'):
            code = self.signup_code(f'design-{lang}@example.com', lang=lang)
            letter = self.box.letters[-1][1]
            html = letter.get_body(('html',)).get_content()
            self.assertIn(f'>{code}</div>', html)
            self.assertIn(f'<html lang="{lang}">', html)
            self.assertNotRegex(html, r'\$[a-z]|\{[a-z]+\}')  # все места заполнены
            # Ничего не грузится со стороны: логотип лежит в самом письме
            self.assertNotRegex(html, r'https?://|<script')
            logo = [part for part in letter.walk() if part.get_content_type() == 'image/png']
            self.assertEqual([part['Content-ID'] for part in logo], ['<logo>'])
            self.assertIn('src="cid:logo"', html)
            self.assertLess(len(letter.as_bytes()), 30_000)

    def test_failed_signup_letter_is_reported(self):
        self.box.broken = True
        self.assertEqual(self.sign_up('nomail@example.com')[0], 502)

    def test_one_network_cannot_burn_the_daily_letters(self):
        ip = {'X-Forwarded-For': '10.77.77.77'}
        statuses = [APIRegressionTests.request.__func__(self, '/api/auth/register', {'email': f'many{i}@example.com', 'password': 'OldPassword1'}, headers=ip)[0] for i in range(16)]
        self.assertEqual(statuses, [200] * 15 + [429])

    def test_code_from_the_letter_sets_a_new_password_and_closes_old_sessions(self):
        address, old = self.person('forgot')
        code = self.code_for(address)
        status, body, headers = self.reset(address, code)
        self.assertEqual((status, body['user']['email']), (200, address))
        self.assertNotIn('password', json.dumps(body))
        fresh = headers['Set-Cookie'].split(';')[0]
        self.assertEqual(self.ask('/api/auth/me', cookie=fresh)[0], 200)
        self.assertEqual(self.ask('/api/auth/me', cookie=old)[0], 401)
        self.assertEqual(self.ask('/api/auth/login', {'email': address, 'password': 'OldPassword1'})[0], 401)
        self.assertEqual(self.ask('/api/auth/login', {'email': address, 'password': 'NewPassword1'})[0], 200)
        # Второй раз тем же кодом не войти
        self.assertEqual(self.reset(address, code)[0], 400)

    def test_letter_speaks_the_language_of_the_page(self):
        address, _ = self.person('langs')
        for lang, words in (('ru', 'новый пароль'), ('uz', 'yangi parol'), ('en', 'new password')):
            code = self.code_for(address, lang)
            letter = self.box.letters[-1][1]
            self.assertIn(words, words_of(letter))
            self.assertIn(code, letter['Subject'])
            self.assertEqual(letter['From'], 'ArzonOL <shop@example.com>')

    def test_unknown_address_gets_the_same_answer_and_no_letter(self):
        self.assertEqual(self.ask('/api/auth/forgot', {'email': 'nobody@example.com'})[:2], (200, {'ok': True}))
        self.assertEqual(self.box.letters, [])
        self.assertEqual(self.reset('nobody@example.com', '123456')[0], 400)

    def test_code_dies_after_five_wrong_tries(self):
        address, _ = self.person('guess')
        code = self.code_for(address)
        wrong = f'{(int(code) + 1) % 10**6:06d}'
        for _ in range(5):
            self.assertEqual(self.reset(address, wrong)[0], 400)
        self.assertEqual(self.reset(address, code)[0], 400)
        # Новый код снова работает, а прежний нет
        self.assertEqual(self.reset(address, self.code_for(address))[0], 200)

    def test_parallel_guesses_get_no_extra_tries_and_one_code_works_once(self):
        address, _ = self.person('race')
        code = self.code_for(address)
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            statuses = list(pool.map(lambda i: self.reset(address, code, f'NewPassword{i}')[0], range(8)))
        self.assertEqual(sorted(statuses), [200] + [400] * 7)

    def test_code_expires_and_is_not_stored_openly(self):
        address, _ = self.person('late')
        code = self.code_for(address)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            stored, minutes = conn.execute("SELECT code_hash, (julianday(expires_at) - julianday('now')) * 1440 FROM password_resets").fetchall()[-1]
            self.assertNotIn(code, stored)
            self.assertAlmostEqual(minutes, 15, delta=0.5)
            conn.execute("UPDATE password_resets SET expires_at = datetime('now', '-1 second')")
        self.assertEqual(self.reset(address, code)[0], 400)

    def test_password_change_in_the_cabinet_cancels_the_code(self):
        address, cookie = self.person('cabinet')
        code = self.code_for(address)
        self.assertEqual(self.ask('/api/profile/password', {'current_password': 'OldPassword1', 'new_password': 'Another123'}, cookie)[0], 200)
        self.assertEqual(self.reset(address, code)[0], 400)

    def test_one_address_gets_at_most_five_letters_an_hour(self):
        address, _ = self.person('flood')
        statuses = [self.ask('/api/auth/forgot', {'email': address})[0] for _ in range(6)]
        # Одно письмо из пяти уже ушло при регистрации
        self.assertEqual(statuses, [200] * 4 + [429] * 2)
        self.assertEqual(len(self.box.letters), 5)

    def test_mail_failure_is_reported_without_the_address_in_the_log(self):
        address, _ = self.person('unlucky')
        self.box.broken = True
        self.assertEqual(self.ask('/api/auth/forgot', {'email': address})[0], 502)
        log = self.log.read_text()
        self.assertIn('SMTPRecipientsRefused', log)
        self.assertNotIn(address, log)

    def test_bad_input_is_refused(self):
        for body in ({'code': '12345'}, {'code': '12345a'}, {'password': '123'}, {'email': 'x'}):
            full = {'email': 'a@example.com', 'code': '123456', 'password': 'NewPassword1', **body}
            self.assertEqual(self.ask('/api/auth/reset', full)[0], 422, body)

    def test_storefront_learns_whether_mail_is_connected(self):
        self.assertIs(self.ask('/api/catalog')[1]['passwordReset'], True)
        proc, base = start_server({**self.env, 'ARZONOL_SMTP_HOST': ''}, Path(self.tmp.name) / 'nomail.log')
        self.addCleanup(lambda: (proc.terminate(), proc.wait(timeout=10)))
        with urllib.request.urlopen(base + '/api/catalog', timeout=10) as response:
            self.assertNotIn('passwordReset', json.loads(response.read()))
        request = urllib.request.Request(base + '/api/auth/forgot', b'{"email":"a@example.com"}', {'Content-Type': 'application/json'})
        with self.assertRaises(urllib.error.HTTPError) as refused:
            urllib.request.urlopen(request, timeout=10)
        self.assertEqual(refused.exception.code, 503)
        refused.exception.close()
        # Без почты регистрация идёт как раньше, сразу
        request = urllib.request.Request(base + '/api/auth/register', b'{"email":"plain@example.com","password":"OldPassword1"}', {'Content-Type': 'application/json'})
        with urllib.request.urlopen(request, timeout=10) as response:
            self.assertEqual(json.loads(response.read())['user']['email'], 'plain@example.com')


class ViewedPriceTests(MailCase):
    """«Недавно смотрели»: с просмотром хранится цена, которую человек тогда видел."""

    def seen(self, cookie):
        return {v['id']: v['price'] for v in self.ask('/api/profile/activity', cookie=cookie)[1]['viewed']}

    def look(self, cookie, product='t04'):
        self.assertEqual(self.ask(f'/api/analytics/view/{product}', {}, cookie)[0], 200)

    def test_the_price_of_the_last_view_is_kept_until_the_next_one(self):
        _, cookie = self.person('viewer')
        self.change("UPDATE offers SET price = 1000000, in_stock = 1 WHERE product_id = 't04'")
        self.look(cookie)
        self.change("UPDATE offers SET price = 900000 WHERE id = (SELECT MIN(id) FROM offers WHERE product_id = 't04')")
        self.assertEqual(self.seen(cookie), {'t04': 1000000})
        self.change("UPDATE product_views SET created_at = datetime('now', '-1 hour')")
        self.look(cookie)
        self.assertEqual(self.seen(cookie), {'t04': 900000})
        # Чужой просмотр по другой цене ничего не меняет
        self.change("UPDATE offers SET price = 800000 WHERE product_id = 't04'")
        self.look(self.person('other')[1])
        self.assertEqual(self.seen(cookie), {'t04': 900000})

    def test_no_price_when_the_product_is_sold_out_or_was_viewed_long_ago(self):
        _, cookie = self.person('early')
        self.change("UPDATE offers SET in_stock = 0 WHERE product_id = 't03'")
        self.look(cookie, 't03')
        self.change("INSERT INTO product_views (user_id, product_id) SELECT id, 'f01' FROM users WHERE email = 'early@example.com'")
        self.assertEqual(self.seen(cookie), {'t03': None, 'f01': None})


class SearchHistoryTests(MailCase):
    def test_a_repeated_search_is_listed_once_with_the_latest_first(self):
        _, cookie = self.person('searcher')
        for query in ('ламинат', 'диван', 'ламинат'):
            self.change("UPDATE search_queries SET created_at = datetime(created_at, '-1 hour')")
            self.assertLess(self.ask('/api/analytics/search', {'query': query}, cookie)[0], 300)
        found = self.ask('/api/profile/activity', cookie=cookie)[1]['searches']
        self.assertEqual([s['query'] for s in found], ['ламинат', 'диван'])
        self.assertTrue(all(s['at'] for s in found))


class PriceLetterTests(MailCase):
    """Письма «Цена опустилась». Обход запускаем сами: на сервере он раз в десять минут."""

    def setUp(self):
        super().setUp()
        self.change('UPDATE users SET price_letters = NULL')
        self.change("UPDATE offers SET price = 1000000, in_stock = 1, updated_at = datetime('now', '-1 day')")

    def price(self, product, price, minutes=60):
        self.change("UPDATE offers SET price = ?, updated_at = datetime('now', ?) WHERE id = (SELECT MIN(id) FROM offers WHERE product_id = ?)",
                    price, f'-{minutes} minutes', product)

    def wait_for(self, cookie, product, target, **extra):
        self.assertEqual(self.ask('/api/tracked', {'product_id': product, 'target_price': target, **extra}, cookie)[0], 200)

    def go_round(self):
        """Один обход. Возвращает письма, которые он отправил."""
        self.box.letters.clear()
        done = subprocess.run([sys.executable, '-c', 'import db, price_letters; print(price_letters.run(db.connect()))'],
                              cwd=ROOT/'backend', env=self.env, capture_output=True, text=True, timeout=30)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(int(done.stdout), 0 if self.box.broken else len(self.box.letters))
        return list(self.box.letters)

    def later(self):
        self.change("UPDATE users SET price_letter_at = datetime('now', '-1 day')")

    def test_one_letter_for_one_named_price(self):
        address, cookie = self.person('drop')
        self.box.letters.clear()
        self.wait_for(cookie, 'f01', 900000, letters=True)
        self.assertEqual(self.go_round(), [])
        self.price('f01', 880000)
        [(to, letter)] = self.go_round()
        self.assertEqual(to, address)
        self.assertTrue(letter['Subject'].startswith('Цена опустилась: '), letter['Subject'])
        for text in (words_of(letter), letter.get_body(('html',)).get_content()):
            self.assertIn('880\xa0000\xa0сум', text)
            self.assertIn('Вы ждали 900\xa0000\xa0сум', text)
            self.assertIn('/ru/product/f01', text)
        # Об этой цене написали: ни новое падение, ни следующий день письма не вернут
        self.price('f01', 700000)
        self.later()
        self.assertEqual(self.go_round(), [])
        # Новая цена — новое ожидание
        self.wait_for(cookie, 'f01', 600000)
        self.assertEqual(self.go_round(), [])
        self.price('f01', 600000)
        self.assertEqual(len(self.go_round()), 1)

    def test_price_must_hold_and_be_in_stock(self):
        _, cookie = self.person('hold')
        self.wait_for(cookie, 'f02', 900000, letters=True)
        self.price('f02', 100000, minutes=5)  # продавец мог ошибиться нулём
        self.assertEqual(self.go_round(), [])
        self.price('f02', 800000)
        self.change("UPDATE offers SET in_stock = 0 WHERE price = 800000")
        self.assertEqual(self.go_round(), [])
        self.change("UPDATE offers SET in_stock = 1")
        self.assertEqual(len(self.go_round()), 1)

    def test_nothing_to_wait_for_means_no_letter(self):
        _, cookie = self.person('reached')
        self.wait_for(cookie, 'f03', 1500000, letters=True)  # товар уже дешевле
        self.assertEqual(self.go_round(), [])
        self.change("UPDATE offers SET price = 2000000 WHERE product_id = 'f03'")
        self.assertEqual(self.go_round(), [])
        self.change("UPDATE offers SET price = 1400000 WHERE product_id = 'f03'")
        self.assertEqual(len(self.go_round()), 1)

    def test_only_those_who_asked_get_letters(self):
        _, silent = self.person('silent')
        _, refused = self.person('refused')
        self.assertIsNone(self.ask('/api/auth/me', cookie=silent)[1]['user']['priceLetters'])
        self.wait_for(silent, 'f04', 900000)
        self.wait_for(refused, 'f04', 900000, letters=False)
        self.assertIs(self.ask('/api/auth/me', cookie=refused)[1]['user']['priceLetters'], False)
        self.price('f04', 800000)
        self.assertEqual(self.go_round(), [])
        # Включили в кабинете: о том, что уже подешевело и видно на сайте, не пишем
        put = lambda on: APIRegressionTests.request.__func__(self, '/api/profile/letters', {'on': on}, silent, 'PUT')
        status, body, _ = put(True)
        self.assertEqual((status, body['user']['priceLetters']), (200, True))
        self.assertEqual(self.go_round(), [])
        # А прежние цели, до которых ещё далеко, начинают ждать
        self.wait_for(silent, 'f05', 900000)
        self.price('f05', 800000)
        self.assertEqual(put(False)[1]['user']['priceLetters'], False)
        self.assertEqual(self.go_round(), [])
        self.assertEqual(self.ask('/api/profile/letters', {'on': True})[0], 405)

    def test_several_products_come_in_one_letter(self):
        address, cookie = self.person('many')
        self.wait_for(cookie, 'q01', 900000, letters=True)
        self.wait_for(cookie, 'q02', 900000)
        self.wait_for(cookie, 'q03', 900000)
        self.price('q01', 800000)
        self.price('q02', 700000)
        [(_, letter)] = self.go_round()
        self.assertEqual(letter['Subject'], 'Подешевели товары, за которыми вы следите')
        self.assertEqual(letter.get_body(('html',)).get_content().count('Посмотреть товар'), 2)
        # Следом подешевел третий: второе письмо в тот же час не шлём, но и не теряем
        self.price('q03', 700000)
        self.assertEqual(self.go_round(), [])
        self.later()
        self.assertEqual(len(self.go_round()), 1)

    def test_broken_mail_delays_the_letter_and_does_not_lose_it(self):
        _, cookie = self.person('broken')
        self.wait_for(cookie, 'q04', 900000, letters=True)
        self.price('q04', 800000)
        port = self.env['ARZONOL_SMTP_PORT']
        self.env['ARZONOL_SMTP_PORT'] = '9'  # почтовый сервер не отвечает
        try:
            self.assertEqual(self.go_round(), [])
        finally:
            self.env['ARZONOL_SMTP_PORT'] = port
        self.assertEqual(len(self.go_round()), 1)
        # Адреса больше нет — повторять незачем
        self.wait_for(cookie, 'q05', 900000)
        self.price('q05', 800000)
        self.later()
        self.box.broken = True
        self.go_round()
        self.box.broken = False
        self.later()
        self.assertEqual(self.go_round(), [])

    def test_letters_stop_from_the_letter_itself(self):
        _, cookie = self.person('stop')
        self.wait_for(cookie, 't01', 900000, letters=True)
        self.wait_for(cookie, 't02', 900000)
        self.price('t01', 800000)
        [(_, letter)] = self.go_round()
        link = re.fullmatch(r'<(https://.+)>', letter['List-Unsubscribe'].strip()).group(1)  # Python 3.11 оставляет пробел от переноса строки
        self.assertEqual(letter['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
        self.assertIn(f'href="{link}"', letter.get_body(('html',)).get_content())
        path = urllib.parse.urlparse(link).path
        wanted = lambda: self.ask('/api/auth/me', cookie=cookie)[1]['user']['priceLetters']
        # Почта сама открывает ссылки из писем: просмотр страницы ничего не выключает
        status, page, _ = self.ask(path)
        self.assertEqual((status, wanted()), (200, True))
        self.assertIn('Не присылать</button>', page)
        # Так нажимает кнопку сама почта: без входа и обычной формой
        request = urllib.request.Request(self.base + path, data=b'List-Unsubscribe=One-Click')
        with urllib.request.urlopen(request, timeout=10) as response:
            self.assertIn('писем о ценах больше не будет', response.read().decode())
        self.assertIs(wanted(), False)
        self.price('t02', 800000)
        self.later()
        self.assertEqual(self.go_round(), [])
        for wrong in ('/api/letters/nope', '/api/letters/%20'):
            self.assertEqual(self.ask(wrong)[0], 404)
            self.assertEqual(self.ask(wrong, {})[0], 404)

    def test_letter_speaks_the_language_and_trusts_no_names(self):
        self.change("UPDATE products SET title_uz = 'Stol <b>1</b>\nBcc: x@example.com' WHERE id = 't03'")
        for lang, words in (('uz', 'Narx tushdi'), ('en', 'Price drop')):
            address = f'price-{lang}@example.com'
            headers = self.sign_up(address, self.signup_code(address, lang=lang), lang=lang)[2]
            self.wait_for(headers['Set-Cookie'].split(';')[0], 't03', 900000, letters=True)
        self.price('t03', 800000)
        letters = dict(self.go_round())
        self.assertEqual(len(letters), 2)
        for lang, words in (('uz', 'Narx tushdi'), ('en', 'Price drop')):
            letter = letters[f'price-{lang}@example.com']
            html = letter.get_body(('html',)).get_content()
            self.assertIn(words, letter['Subject'])
            self.assertIn(f'<html lang="{lang}">', html)
            self.assertIsNone(letter['Bcc'])
            self.assertNotRegex(html, r'\$[a-z]|<b>1|<script')


class MailSetupTests(unittest.TestCase):
    def test_settings_file_keeps_other_lines_and_is_private(self):
        with tempfile.TemporaryDirectory(prefix='arzonol-env-') as folder:
            path = Path(folder) / 'arzonol.env'
            path.write_text('OPENROUTER_API_KEY=keep\nARZONOL_SMTP_USER=old\n')
            code = "import sys; from pathlib import Path; from mail_setup import save; " \
                   "save(Path(sys.argv[1]), {'ARZONOL_SMTP_USER': 'new@example.com', 'ARZONOL_SMTP_PASSWORD': 'a$b \"c'})"
            subprocess.run([sys.executable, '-c', code, str(path)], cwd=ROOT/'backend', check=True)
            self.assertEqual(path.read_text(), 'OPENROUTER_API_KEY=keep\nARZONOL_SMTP_USER=new@example.com\nARZONOL_SMTP_PASSWORD="a\\$b \\"c"\n')
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertEqual([p.name for p in Path(folder).iterdir()], ['arzonol.env'])


class APIRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(prefix='arzonol-test-')
        cls.db = Path(cls.tmp.name) / 'test.db'
        cls.env = {**os.environ, 'ARZONOL_LOAD_ENV': '0', 'ARZONOL_DB_PATH': str(cls.db), 'OPENROUTER_API_KEY': ''}
        subprocess.run([sys.executable, 'seed.py'], cwd=ROOT/'backend', env=cls.env, check=True, stdout=subprocess.DEVNULL)
        cls.proc, cls.base = start_server(cls.env, Path(cls.tmp.name)/'server.log')
        cls.cookies = []
        for i in range(4):
            status, data, headers = cls.request('/api/auth/register', {'email': f'person{i}@example.com','password':'TestPassword123','name':'<b>Test</b>'})
            assert status == 200, (status, data)
            cls.cookies.append(headers['Set-Cookie'].split(';')[0])
        with closing(sqlite3.connect(cls.db)) as conn, conn:
            conn.execute("UPDATE users SET is_admin=1 WHERE email='person0@example.com'")
        cls.admin, cls.member, cls.other, cls.buyer = cls.cookies

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate(); cls.proc.wait(timeout=10)
        cls.tmp.cleanup()

    @classmethod
    def request(cls, path, body=None, cookie=None, method=None, headers=None):
        hdr = {'Content-Type':'application/json', **(headers or {})}
        if cookie: hdr['Cookie'] = cookie
        req = urllib.request.Request(cls.base+path, data=json.dumps(body).encode() if body is not None else None, headers=hdr, method=method)
        try:
            response = urllib.request.urlopen(req, timeout=10)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            raw = response.read().decode('utf-8', 'replace')
            try: data = json.loads(raw)
            except ValueError: data = raw
            return response.status, data, response.headers

    def test_public_catalog_and_assets_never_expose_secrets(self):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("UPDATE platforms SET api_key='FAKE_TEST_SECRET',feed_url='https://example.invalid/private' WHERE id='uzum'")
        status, body, headers = self.request('/api/catalog')
        self.assertEqual(status, 200)
        for platform in body['platforms']:
            self.assertEqual(set(platform) - {'kind'}, {'id','name','color','site_url'})
        self.assertNotIn('FAKE_TEST_SECRET', json.dumps(body))
        self.assertEqual(headers['Cache-Control'], 'no-store')
        for path in ('/backend/.env','/backend/arzonol.db','/.git/config','/backend/data/demo_catalog.json','/frontend/index.html','/docs/arzonol-presentation.pdf','/assets/%2e%2e/backend/.env','/%2e%2e/etc/passwd','/assets/js/../../backend/data/demo_catalog.json'):
            self.assertEqual(self.request(path)[0], 404, path)
        self.assertNotIn('DEFAULT_PRODUCTS', self.request('/assets/js/data.js')[1])

    def test_public_pages_and_product_images_survive_layout_change(self):
        for path in ('/', '/admin', '/favicon.ico', '/assets/css/styles.css', '/assets/css/admin.css',
                     '/assets/img/logo-turquoise.png', '/assets/img/logos/uzum.webp',
                     '/assets/img/products/furniture/f01.jpg',
                     '/assets/img/products/electronics/t01.jpg',
                     '/assets/img/products/construction/q01.jpg'):
            self.assertEqual(self.request(path)[0], 200, path)

    def test_existing_demo_image_paths_migrate_without_touching_custom_paths(self):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("UPDATE products SET image='/assets/img/products/f01.jpg' WHERE id='f01'")
            conn.execute("UPDATE products SET image='/assets/img/custom/t01.jpg' WHERE id='t01'")
            conn.execute("UPDATE product_images SET path='/assets/img/products/f01-1.jpg' "
                         "WHERE product_id='f01' AND path='/assets/img/products/furniture/f01-1.jpg'")
            conn.execute("INSERT INTO product_images(product_id,path,position) VALUES "
                         "('f01','/assets/img/products/f01-2.jpg',1)")
        subprocess.run([sys.executable, '-c', 'from db import init_db; init_db()'],
                       cwd=ROOT/'backend', env=self.env, check=True)
        with closing(sqlite3.connect(self.db)) as conn:
            self.assertEqual(conn.execute("SELECT image FROM products WHERE id='f01'").fetchone()[0],
                             '/assets/img/products/furniture/f01.jpg')
            self.assertEqual(conn.execute("SELECT image FROM products WHERE id='t01'").fetchone()[0],
                             '/assets/img/custom/t01.jpg')
            for number in (1, 2):
                new_path = f'/assets/img/products/furniture/f01-{number}.jpg'
                old_path = f'/assets/img/products/f01-{number}.jpg'
                self.assertEqual(conn.execute('SELECT COUNT(*) FROM product_images WHERE path=?',
                                              (new_path,)).fetchone()[0], 1)
                self.assertEqual(conn.execute('SELECT COUNT(*) FROM product_images WHERE path=?',
                                              (old_path,)).fetchone()[0], 0)
        subprocess.run([sys.executable, 'seed.py'], cwd=ROOT/'backend', env=self.env,
                       check=True, stdout=subprocess.DEVNULL)

    def test_cookie_auth_and_access_control(self):
        status, body, headers = self.request('/api/auth/login', {'email':'person1@example.com','password':'TestPassword123'})
        self.assertEqual(status, 200)
        self.assertNotIn('token', body)
        self.assertIn('HttpOnly', headers['Set-Cookie'])
        self.assertIn('SameSite=strict', headers['Set-Cookie'])
        self.assertEqual(self.request('/api/auth/me', cookie=self.member)[0], 200)
        self.assertEqual(self.request('/api/stats/full')[0], 401)
        self.assertEqual(self.request('/api/stats/full', cookie=self.member)[0], 403)
        self.assertEqual(self.request('/api/stats/full', cookie=self.admin)[0], 200)
        self.assertEqual(self.request('/api/tracked', {'product_id':'t01'}, self.member, headers={'Origin':'https://other.invalid'})[0], 403)
        self.assertEqual(self.request('/api/auth/login', {'email':'person1@example.com','password':'TestPassword123'}, headers={'Origin':'null'})[0], 403)

    def test_guest_filters_have_availability_without_prices(self):
        status, guest, _ = self.request('/api/products')
        self.assertEqual(status, 200)
        self.assertFalse(guest['unlocked'])
        self.assertEqual(len(guest['products']), 36)
        self.assertTrue(any(p['availability'] for p in guest['products']))
        for p in guest['products']:
            self.assertEqual(p['offers'], [])
            self.assertEqual(p['history'], [])
            for offer in p['availability']:
                self.assertEqual(set(offer), {'platform','inStock'})
        self.assertTrue(self.request('/api/products',cookie=self.member)[1]['unlocked'])

    def test_validation_and_atomic_comparison(self):
        for price in (-1, 0, 10**13):
            self.assertEqual(self.request('/api/tracked',{'product_id':'t01','target_price':price},self.member)[0],422)
        self.assertEqual(self.request('/api/tracked',{'product_id':'missing'},self.member)[0],404)
        self.assertEqual(self.request('/api/analytics/view/missing',{},self.member)[0],404)
        self.assertEqual(self.request('/api/compare',['t01'],self.member,method='PUT')[0],200)
        self.assertEqual(self.request('/api/compare',['missing'],self.member,method='PUT')[0],404)
        self.assertEqual(self.request('/api/compare',cookie=self.member)[1]['compare'],['t01'])
        self.assertEqual(self.request('/api/compare',['t01']*5,self.member,method='PUT')[0],422)
        self.assertEqual(self.request('/api/profile',{'region':'missing'},self.member,method='PUT')[0],422)
        self.assertEqual(self.request('/api/admin/platforms/create',{'id':"x');alert(1)",'name':'Bad','color':'#000000'},self.admin)[0],422)
        self.assertEqual(self.request('/api/admin/platforms/create',{'id':'bad-url','name':'Bad','color':'#000000','site_url':'javascript:alert(1)'},self.admin)[0],422)

    def test_seed_preserves_activity_and_integration_settings(self):
        self.request('/api/tracked',{'product_id':'t02','target_price':12345},self.member)
        self.request('/api/compare',['t02'],self.member,method='PUT')
        self.request('/api/analytics/view/t02',{},self.member)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("UPDATE platforms SET api_key='PRESERVE',feed_url='https://example.invalid/feed',sync_interval=120 WHERE id='uzum'")
            conn.execute("INSERT INTO sync_logs(platform_id,status,message) VALUES ('uzum','demo','keep')")
            tables=['users','sessions','tracked_products','compare_items','product_views','sync_logs','offers','price_history','product_images']
            before={t:conn.execute('SELECT * FROM '+t+' ORDER BY rowid').fetchall() for t in tables}
        for _ in range(2):
            subprocess.run([sys.executable,'seed.py'],cwd=ROOT/'backend',env=self.env,check=True,stdout=subprocess.DEVNULL)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            after={t:conn.execute('SELECT * FROM '+t+' ORDER BY rowid').fetchall() for t in tables}
            self.assertEqual(before,after)
            self.assertEqual(conn.execute("SELECT api_key,sync_interval FROM platforms WHERE id='uzum'").fetchone(),('PRESERVE',120))

    def test_demo_sync_does_not_claim_fresh_prices(self):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            before=conn.execute('SELECT id,price,updated_at FROM offers ORDER BY id').fetchall()
            last=conn.execute("SELECT last_sync_at FROM platforms WHERE id='uzum'").fetchone()
        status,body,_=self.request('/api/admin/integrations/test',{'platform_id':'uzum','feed_url':'https://example.invalid/feed','integration_type':'feed'},self.admin)
        self.assertEqual(status,200); self.assertTrue(body['demo']); self.assertIsNone(body['latency_ms'])
        for route in ('/api/admin/integrations/sync/uzum','/api/admin/integrations/sync-all'):
            status,body,_=self.request(route,{},self.admin)
            self.assertEqual(status,200); self.assertTrue(body['demo'])
        with closing(sqlite3.connect(self.db)) as conn, conn:
            self.assertEqual(before,conn.execute('SELECT id,price,updated_at FROM offers ORDER BY id').fetchall())
            self.assertEqual(last,conn.execute("SELECT last_sync_at FROM platforms WHERE id='uzum'").fetchone())

    def test_price_advisor_without_key_and_without_history(self):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            saved=conn.execute("SELECT product_id,period,price FROM price_history WHERE product_id='t01'").fetchall()
            conn.execute("DELETE FROM price_history WHERE product_id='t01'")
        try:
            status,body,_=self.request('/api/ai/price-advisor/t01',cookie=self.member)
            self.assertEqual(status,200)
            self.assertEqual(body['status'],'insufficient_data')
            self.assertIsNone(body['avg_price']); self.assertIsNone(body['diff_pct'])
            self.assertNotIn('10%',body['advice'])
            with closing(sqlite3.connect(self.db)) as conn, conn:
                price=conn.execute("SELECT MIN(price) FROM offers WHERE product_id='t01' AND in_stock=1").fetchone()[0]
                conn.executemany('INSERT INTO price_history(product_id,period,price) VALUES (?,?,?)',[('t01','2026-01',price),('t01','2026-02',price)])
            body=self.request('/api/ai/price-advisor/t01',cookie=self.member)[1]
            self.assertEqual(body['status'],'fair_price')
            self.assertEqual(body['diff_pct'],0)
        finally:
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("DELETE FROM price_history WHERE product_id='t01'")
                conn.executemany('INSERT INTO price_history(product_id,period,price) VALUES (?,?,?)',saved)

    def go(self, path, cookie=None, agent='Mozilla/5.0 Test'):
        """GET без перехода по редиректу: нужен сам ответ сервера."""
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **kw): return None
        hdr = {'User-Agent': agent, **({'Cookie': cookie} if cookie else {})}
        try:
            response = urllib.request.build_opener(NoRedirect).open(urllib.request.Request(self.base + path, headers=hdr), timeout=10)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.status, response.headers

    def clicks(self):
        with closing(sqlite3.connect(self.db)) as conn:
            return conn.execute('SELECT product_id, platform_id, user_id, price, source FROM outbound_clicks ORDER BY id').fetchall()

    def test_shop_click_is_logged_and_carries_partner_params(self):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            saved = conn.execute("SELECT url FROM offers WHERE product_id='t01' AND platform_id='uzum'").fetchone()[0]
            conn.execute("UPDATE offers SET url='https://shop.example/item?id=5&utm_source=old' WHERE product_id='t01' AND platform_id='uzum'")
            conn.execute("DELETE FROM outbound_clicks")
        try:
            # Без договора — метки utm; свои параметры магазина сохраняются, одинаковые заменяются
            status, headers = self.go('/api/go/t01/uzum?src=buy', cookie=self.member)
            self.assertEqual(status, 302)
            location = headers['Location']
            self.assertTrue(location.startswith('https://shop.example/item?id=5&'), location)
            self.assertIn('utm_source=arzonol', location)
            self.assertNotIn('utm_source=old', location)
            self.assertEqual(headers['Cache-Control'], 'no-store')
            rows = self.clicks()
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0][:2], ('t01', 'uzum'))
            self.assertIsNotNone(rows[0][2])
            self.assertEqual(rows[0][4], 'buy')

            # Параметры из договора, номер перехода подставляется; гость тоже уходит в магазин
            status, body, _ = self.request('/api/admin/integrations/save', {'platform_id': 'uzum', 'feed_url': 'https://example.invalid/feed', 'affiliate_params': 'ref=arzonol&sub={click_id}'}, cookie=self.admin)
            self.assertEqual(status, 200, body)
            status, headers = self.go('/api/go/t01/uzum?src=<script>')
            self.assertEqual(status, 302)
            rows = self.clicks()
            self.assertIn(f'sub={len(rows) and self.last_click_id()}', headers['Location'])
            self.assertIn('ref=arzonol', headers['Location'])
            self.assertNotIn('utm_source=arzonol', headers['Location'])  # метки договора вместо наших utm
            self.assertIsNone(rows[-1][2])
            self.assertEqual(rows[-1][4], '')  # неизвестный источник не пишется

            # Робот уходит в магазин, но не засчитывается
            before = len(self.clicks())
            self.assertEqual(self.go('/api/go/t01/uzum', agent='Googlebot/2.1')[0], 302)
            self.assertEqual(len(self.clicks()), before)

            # Плохие параметры договора не сохраняются
            self.assertEqual(self.request('/api/admin/integrations/save', {'platform_id': 'uzum', 'feed_url': 'https://example.invalid/feed', 'affiliate_params': 'a=1#x" onload'}, cookie=self.admin)[0], 422)

            # Отчёт в админке
            status, stats, _ = self.request('/api/stats/full', cookie=self.admin)
            self.assertEqual(status, 200)
            self.assertEqual(stats['totals']['clicks'], before)
            self.assertEqual(stats['daily'][-1]['clicks'], before)  # сегодня по Ташкенту — последний день
            self.assertEqual(len(stats['daily']), 30)
            self.assertEqual(stats['clicksByPlatform'][0]['count'], before)
            self.assertEqual(self.request('/api/stats/full', cookie=self.member)[0], 403)
        finally:
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("UPDATE offers SET url=? WHERE product_id='t01' AND platform_id='uzum'", (saved,))
                conn.execute("UPDATE platforms SET affiliate_params='' WHERE id='uzum'")

    def last_click_id(self):
        with closing(sqlite3.connect(self.db)) as conn:
            return conn.execute('SELECT MAX(id) FROM outbound_clicks').fetchone()[0]

    def test_shop_click_refuses_demo_and_foreign_links(self):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            saved = conn.execute("SELECT url FROM offers WHERE product_id='t01' AND platform_id='uzum'").fetchone()[0]
        try:
            for url in ('#demo', 'javascript:alert(1)', '//evil.example/x', 'data:text/html,hi'):
                with closing(sqlite3.connect(self.db)) as conn, conn:
                    conn.execute("UPDATE offers SET url=? WHERE product_id='t01' AND platform_id='uzum'", (url,))
                self.assertEqual(self.go('/api/go/t01/uzum')[0], 404, url)
            self.assertEqual(self.go('/api/go/nope/uzum')[0], 404)
        finally:
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("UPDATE offers SET url=? WHERE product_id='t01' AND platform_id='uzum'", (saved,))

    def test_demo_offers_lead_to_shop_search_and_reseed_keeps_admin_links(self):
        def url(product, platform):
            with closing(sqlite3.connect(self.db)) as conn:
                return conn.execute('SELECT url FROM offers WHERE product_id=? AND platform_id=?', (product, platform)).fetchone()[0]
        self.assertEqual(url('f01', 'olcha'), 'https://olcha.uz/ru/search?q=%D1%83%D0%B3%D0%BB%D0%BE%D0%B2%D0%BE%D0%B9+%D0%B4%D0%B8%D0%B2%D0%B0%D0%BD')
        self.assertEqual(url('f01', 'zoodmall'), '#demo')
        saved = url('f02', 'uzum')
        try:
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("UPDATE offers SET url='https://shop.example/bed' WHERE product_id='f02' AND platform_id='uzum'")
                conn.execute("UPDATE offers SET url='#demo' WHERE product_id='f03' AND platform_id='uzum'")
            subprocess.run([sys.executable, 'seed.py'], cwd=ROOT/'backend', env=self.env, check=True, stdout=subprocess.DEVNULL)
            self.assertEqual(url('f02', 'uzum'), 'https://shop.example/bed')
            self.assertTrue(url('f03', 'uzum').startswith('https://uzum.uz/ru/search?query='))
        finally:
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("UPDATE offers SET url=? WHERE product_id='f02' AND platform_id='uzum'", (saved,))

    def test_product_details_are_public_and_carry_no_prices(self):
        status, body, _ = self.request('/api/products/f01/details')
        self.assertEqual(status, 200)
        self.assertTrue(body['description']['ru'].startswith('Угловой диван'))
        self.assertTrue(all(body['description'][lang] for lang in ('ru', 'uz', 'en')))
        spec = body['specs'][0]
        self.assertEqual(spec['label'], {'ru': 'Размеры', 'uz': "O'lchamlari", 'en': 'Dimensions'})
        self.assertEqual(spec['value']['en'], '280×180×90 cm')
        self.assertNotIn('price', json.dumps(body))
        self.assertEqual(self.request('/api/products/nope/details')[0], 404)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("DELETE FROM product_details WHERE product_id='f02'")
        try:
            status, body, _ = self.request('/api/products/f02/details')
            self.assertEqual((status, body['specs'], body['description']['ru']), (200, [], ''))
        finally:
            subprocess.run([sys.executable, 'seed.py'], cwd=ROOT/'backend', env=self.env, check=True, stdout=subprocess.DEVNULL)

    def test_admin_demand_report_counts_by_tashkent_days_and_people(self):
        report = lambda days: self.request(f'/api/stats/full?days={days}', cookie=self.admin)
        self.assertEqual(report(7)[0], 422)
        base = report(30)[1]
        with closing(sqlite3.connect(self.db)) as conn, conn:
            ids = [r[0] for r in conn.execute("SELECT id FROM users WHERE email LIKE 'person%' ORDER BY email")]
            # 20:30 UTC — в Ташкенте уже следующий день, 01:30
            conn.execute("INSERT INTO product_views (user_id, product_id, created_at) VALUES (?, 't02', date('now','-10 days') || ' 20:30:00')", (ids[1],))
            conn.execute("INSERT INTO product_views (user_id, product_id, created_at) VALUES (NULL, 't02', datetime('now','-45 days'))")
            for query, found in (('Zxlustra', 0), ('zxlustra', 0), ('zxdivan', 0), ('zxdivan', 3)):
                conn.execute("INSERT INTO search_queries (query, results, created_at) VALUES (?,?,datetime('now'))", (query, found))
            day = conn.execute("SELECT date('now','-9 days'), CAST(strftime('%w','now','-9 days') AS INTEGER)").fetchone()
        try:
            month, quarter = report(30)[1], report(90)[1]
            count = lambda stats, date: next((d['views'] for d in stats['daily'] if d['date'] == date), None)
            self.assertEqual(count(month, day[0]), count(base, day[0]) + 1)
            self.assertEqual(month['hours'][(day[1] + 6) % 7][1], base['hours'][(day[1] + 6) % 7][1] + 1)
            self.assertEqual(month['totals']['views'], base['totals']['views'] + 1)
            self.assertEqual(month['previous']['views'], base['previous']['views'] + 1)  # 45 дней назад
            self.assertEqual(quarter['totals']['views'], base['totals']['views'] + base['previous']['views'] + 2)
            self.assertEqual(len(quarter['daily']), 90)
            # Не нашли ни разу. Запрос, который хоть раз нашёл товар, сюда не попадает
            missing = {q['query'].lower(): q['count'] for q in month['notFound']}
            self.assertEqual(missing.get('zxlustra'), 2)
            self.assertNotIn('zxdivan', missing)
            funnel = month['funnel']
            self.assertGreaterEqual(funnel['viewed'], 1)
            self.assertTrue(funnel['viewed'] >= funnel['tracking'] >= funnel['priced'] >= funnel['went'])
            # В демо ни один магазин не подключён, даже если стоит «включён»
            platforms = self.request('/api/admin/integrations', cookie=self.admin)[1]['platforms']
            self.assertFalse(any(p['connected'] for p in platforms))
        finally:
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("DELETE FROM search_queries WHERE lower(query) LIKE 'zx%'")
                conn.execute("DELETE FROM product_views WHERE created_at LIKE '% 20:30:00' OR created_at < datetime('now','-40 days')")

    def test_client_errors_are_grouped_stripped_and_admin_only(self):
        ua = {'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36'}
        report = {'message': 'TypeError: x is undefined', 'source': 'http://site.test/_app/a.js?v=1:10:5',
                  'stack': 'TypeError\n    at f (http://site.test/_app/a.js?v=1:10:5)', 'page': 'http://site.test/ru/search?q=secret#top'}
        for _ in range(3):
            self.assertEqual(self.request('/api/errors', report, headers=ua)[0], 204)
        # Робот не пишется, пустое сообщение отклоняется
        self.assertEqual(self.request('/api/errors', report, headers={'User-Agent': 'Googlebot/2.1'})[0], 204)
        self.assertEqual(self.request('/api/errors', {'message': ''}, headers=ua)[0], 422)

        self.assertEqual(self.request('/api/admin/errors', cookie=self.member)[0], 403)
        self.assertEqual(self.request('/api/admin/errors')[0], 401)
        status, body, _ = self.request('/api/admin/errors', cookie=self.admin)
        self.assertEqual(status, 200)
        row = next(e for e in body['errors'] if e['message'] == 'TypeError: x is undefined')
        self.assertEqual(row['count'], 3)
        self.assertEqual(row['page'], '/ru/search')
        self.assertEqual(row['source'], '/_app/a.js')
        self.assertNotIn('secret', json.dumps(body))
        self.assertNotIn('site.test', row['stack'])
        self.assertEqual(row['browser'], 'Chrome · Android')

        self.assertEqual(self.request(f"/api/admin/errors/{row['id']}", cookie=self.member, method='DELETE')[0], 403)
        self.assertEqual(self.request(f"/api/admin/errors/{row['id']}", cookie=self.admin, method='DELETE')[0], 204)
        body = self.request('/api/admin/errors', cookie=self.admin)[1]
        self.assertFalse(any(e['message'] == 'TypeError: x is undefined' for e in body['errors']))

    # Самое маленькое фото: заголовок JPEG и пустое тело
    PHOTO = 'data:image/jpeg;base64,' + base64.b64encode(b'\xff\xd8\xff\xe0' + b'0' * 64).decode()
    APPLY = {'name': '  Склад   у дома ', 'phone': '90 123-45-67', 'telegram': 'https://t.me/sklad_test', 'region': 'tashkent',
             'address': 'Строительный рынок, ряд 5', 'categories': ['qurilish'], 'photo': PHOTO}

    def seller(self, cookie=None):
        """Одобренный продавец. После теста от него ничего не остаётся: база у тестов общая."""
        def clean():
            with closing(sqlite3.connect(self.db)) as conn, conn:
                for sql in ("DELETE FROM outbound_clicks WHERE platform_id LIKE 'seller-%'", "DELETE FROM offers WHERE platform_id LIKE 'seller-%'",
                            "DELETE FROM seller_suggestions", "DELETE FROM sellers", "DELETE FROM platforms WHERE kind='seller'",
                            "DELETE FROM product_images WHERE product_id LIKE 'p%'", "DELETE FROM products WHERE id LIKE 'p%'", "DELETE FROM photos"):
                    conn.execute(sql)
        self.addCleanup(clean)
        cookie = cookie or self.member
        status, body, _ = self.request('/api/seller/apply', self.APPLY, cookie)
        self.assertEqual(status, 200, body)
        status, listed, _ = self.request(f"/api/admin/sellers/{body['seller']['id']}", {'decision': 'approved'}, self.admin)
        self.assertEqual(status, 200, listed)
        return f"seller-{body['seller']['id']}"

    def offer(self, product, platform, cookie=None):
        body = self.request(f'/api/products/{product}', cookie=cookie or self.buyer)[1]
        return next((o for o in body['product']['offers'] if o['platform'] == platform), None)

    def test_seller_application_is_checked_before_anything_opens(self):
        self.assertEqual(self.request('/api/seller')[0], 401)
        self.assertEqual(self.request('/api/seller/apply', self.APPLY)[0], 401)
        self.assertIsNone(self.request('/api/seller', cookie=self.member)[1]['seller'])
        for wrong in ({'phone': '12345'}, {'phone': '+998 00 000-00-00'}, {'telegram': 'a b'}, {'region': 'mars'}, {'categories': ['x']},
                      {'categories': []}, {'name': ' x '}, {'address': ''}, {'photo': 'data:text/html;base64,PGI+'},
                      {'photo': 'data:image/jpeg;base64,PGI+PGI+'}):
            self.assertEqual(self.request('/api/seller/apply', {**self.APPLY, **wrong}, self.member)[0], 422, wrong)
        platform = self.seller()
        mine = self.request('/api/seller', cookie=self.member)[1]['seller']
        self.assertEqual((mine['name'], mine['phone'], mine['telegram'], mine['status']),
                         ('Склад у дома', '+998901234567', 'sklad_test', 'approved'))
        self.assertEqual(self.request('/api/seller/apply', self.APPLY, self.member)[0], 409)  # проверенную заявку не подменить
        # Чужие люди: ни кабинета, ни списка заявок, ни фото точки
        self.assertEqual(self.request('/api/seller/offers/q01', {'price': 60000}, self.buyer, 'PUT')[0], 403)
        self.assertEqual(self.request('/api/admin/sellers', cookie=self.member)[0], 403)
        self.assertEqual(self.request(f"/api/admin/sellers/{mine['id']}", {'decision': 'paused'}, self.member)[0], 403)
        self.assertEqual([self.request(mine['photo'], cookie=c)[0] for c in (None, self.buyer, self.member, self.admin)], [404, 404, 200, 200])
        self.assertEqual(self.request('/api/admin/platforms/create', {'id': 'seller-7', 'name': 'Чужой', 'color': '#112233'}, self.admin)[0], 400)
        # В справочнике продавец помечен, среди подключаемых магазинов его нет
        listed = {p['id']: p for p in self.request('/api/catalog')[1]['platforms']}
        self.assertEqual(listed[platform]['kind'], 'seller')
        self.assertNotIn('kind', listed['uzum'])
        shops = self.request('/api/admin/integrations', cookie=self.admin)[1]['platforms']
        self.assertNotIn(platform, [p['id'] for p in shops])
        self.assertEqual(self.request(f'/api/admin/integrations/sync/{platform}', {}, self.admin)[0], 404)

    def test_rejected_seller_sees_the_reason_and_applies_again(self):
        self.seller(self.buyer)  # уборка за всеми продавцами
        first = self.request('/api/seller/apply', self.APPLY, self.member)[1]['seller']
        self.request(f"/api/admin/sellers/{first['id']}", {'decision': 'rejected', 'note': ' Нет адреса '}, self.admin)
        mine = self.request('/api/seller', cookie=self.member)[1]['seller']
        self.assertEqual((mine['status'], mine['note']), ('rejected', 'Нет адреса'))
        again = self.request('/api/seller/apply', {**self.APPLY, 'photo': None}, self.member)[1]['seller']
        self.assertEqual((again['id'], again['status'], again['note'], again['photo']), (first['id'], 'pending', '', first['photo']))
        self.assertEqual(self.request(f"/api/admin/sellers/{first['id']}", {'decision': 'paused'}, self.admin)[0], 409)

    def test_seller_price_reaches_buyers_with_contacts_only_after_sign_in(self):
        platform = self.seller()
        market = [o['price'] for o in self.request('/api/products/q01', cookie=self.buyer)[1]['product']['offers'] if o['inStock']]
        price = min(market) - 1000
        status, body, _ = self.request('/api/seller/offers/q01', {'price': price, 'delivery': True}, self.member, 'PUT')
        self.assertEqual(status, 200, body)
        row = body['offers'][0]
        self.assertEqual((row['id'], row['price'], row['low'], row['inStock'], row['daysLeft']), ('q01', price, min(market), True, 7))
        shown = self.offer('q01', platform)
        self.assertEqual(shown['url'], 'https://t.me/sklad_test')
        self.assertEqual({k: shown['seller'][k] for k in ('phone', 'telegram', 'region', 'address')},
                         {'phone': '+998901234567', 'telegram': 'sklad_test', 'region': 'tashkent', 'address': 'Строительный рынок, ряд 5'})
        guest = self.request('/api/products/q01')
        self.assertEqual(guest[1]['product']['minPrice'], price)
        self.assertIn({'platform': platform, 'inStock': True}, guest[1]['product']['availability'])
        self.assertNotIn('901234567', json.dumps(self.request('/api/products')[1]) + json.dumps(self.request('/api/catalog')[1]))
        # Лишний или потерянный ноль
        for wrong in (price // 10, max(market) * 10):
            status, body, _ = self.request('/api/seller/offers/q01', {'price': wrong}, self.member, 'PUT')
            self.assertEqual((status, body['detail'].split(':')[0]), (422, 'price-range'))
        self.assertEqual(self.request('/api/seller/offers/zzz', {'price': price}, self.member, 'PUT')[0], 404)
        # Новые контакты действуют на все цены сразу
        self.request('/api/seller/contacts', {'phone': '+998 93 765 43 21', 'telegram': '', 'region': 'samarkand', 'address': 'Рынок, ряд 7'}, self.member, 'PUT')
        shown = self.offer('q01', platform)
        self.assertEqual((shown['url'], shown['seller']['phone'], shown['seller']['region']), ('', '+998937654321', 'samarkand'))
        self.assertEqual(self.request('/api/seller/offers/q01', cookie=self.member, method='DELETE')[1]['offers'], [])
        self.assertIsNone(self.offer('q01', platform))

    def test_seller_price_hides_after_a_week_everywhere_and_returns_when_confirmed(self):
        platform = self.seller()
        before = self.request('/api/products/q01')[1]['product']
        price = before['minPrice'] - 1000
        self.request('/api/seller/offers/q01', {'price': price}, self.member, 'PUT')
        self.request('/api/tracked', {'product_id': 'q01', 'target_price': price}, self.buyer)
        self.addCleanup(lambda: self.request('/api/tracked/q01', cookie=self.buyer, method='DELETE'))
        wish = lambda: [n['product_id'] for n in self.request('/api/notifications', cookie=self.buyer)[1]['notifications']]
        age = lambda days: self.run_sql("UPDATE offers SET updated_at = datetime('now', ?) WHERE platform_id = ?", f'-{days} days', platform)
        mine = lambda: self.request('/api/seller', cookie=self.member)[1]['offers'][0]
        self.assertIn('q01', wish())
        age(6.5)
        self.assertEqual((mine()['daysLeft'], self.request('/api/products/q01')[1]['product']['minPrice']), (1, price))
        age(7.1)
        self.assertEqual(mine()['daysLeft'], 0)
        self.assertEqual(self.request('/api/products/q01')[1]['product'], before)
        self.assertNotIn('q01', wish())
        self.assertEqual(self.go(f'/api/go/q01/{platform}')[0], 404)
        self.assertNotIn(platform, json.dumps(self.request('/api/showcase')[1]))
        self.assertEqual(self.request('/api/seller/confirm', {}, self.member)[1]['offers'][0]['daysLeft'], 7)
        self.assertEqual(self.request('/api/products/q01')[1]['product']['minPrice'], price)
        # Администратор скрывает продавца и возвращает
        number = platform.split('-')[1]
        self.request(f'/api/admin/sellers/{number}', {'decision': 'paused', 'note': 'Жалоба'}, self.admin)
        self.assertEqual(self.request('/api/products/q01')[1]['product'], before)
        self.assertNotIn(platform, [p['id'] for p in self.request('/api/catalog')[1]['platforms']])
        self.assertEqual(self.request('/api/seller/confirm', {}, self.member)[0], 403)
        self.request(f'/api/admin/sellers/{number}', {'decision': 'approved'}, self.admin)
        self.assertEqual(self.request('/api/products/q01')[1]['product']['minPrice'], price)

    def test_buyer_reaches_the_seller_and_the_contact_is_counted(self):
        platform = self.seller()
        self.request('/api/seller/offers/q01', {'price': 60000}, self.member, 'PUT')
        status, headers = self.go(f'/api/go/q01/{platform}?src=page&lang=uz', self.buyer)
        location = headers['Location']
        self.assertEqual(status, 302)
        self.assertTrue(location.startswith('https://t.me/sklad_test?text=Assalomu'), location)
        self.assertNotIn('utm_', location)
        browser = {'User-Agent': 'Mozilla/5.0 Test'}
        self.assertEqual(self.request(f'/api/go/q01/{platform}', cookie=self.buyer, method='POST', headers=browser)[0], 204)
        self.assertEqual(self.request('/api/go/q01/uzum', cookie=self.buyer, method='POST', headers=browser)[0], 404)
        self.request('/api/analytics/view/q01', {}, self.buyer)
        body = self.request('/api/seller', cookie=self.member)[1]
        self.assertEqual((body['offers'][0]['contacts'], body['offers'][0]['views']), (2, 1))
        self.assertEqual((len(body['days']), body['days'][-1]['count']), (30, 2))

    def test_shop_page_shows_goods_to_a_guest_and_prices_only_after_sign_in(self):
        platform = self.seller()
        number = platform.split('-')[1]
        path = f'/api/shops/{number}'
        market = [o['price'] for o in self.request('/api/products/q01', cookie=self.buyer)[1]['product']['offers'] if o['inStock']]
        self.request('/api/seller/offers/q01', {'price': max(market), 'delivery': True}, self.member, 'PUT')
        self.request('/api/seller/offers/q02', {'price': 70000, 'in_stock': False}, self.member, 'PUT')
        status, guest, _ = self.request(path)
        self.assertEqual((status, guest['name'], guest['region'], guest['categories'], guest['unlocked']),
                         (200, 'Склад у дома', 'tashkent', ['qurilish'], False))
        self.assertEqual(guest['offers'], [{'id': 'q01', 'inStock': True, 'delivery': True}, {'id': 'q02', 'inStock': False, 'delivery': False}])
        self.assertFalse({'phone', 'telegram', 'address'} & set(guest))
        shown = self.request(path, cookie=self.buyer)[1]
        self.assertEqual((shown['phone'], shown['telegram'], shown['address']), ('+998901234567', 'sklad_test', 'Строительный рынок, ряд 5'))
        self.assertEqual((shown['offers'][0]['price'], shown['offers'][0]['low']), (max(market), min(market)))
        self.assertEqual([self.request(f'/api/shops/{n}')[0] for n in ('999999', 'abc', '9' * 30)], [404, 422, 422])
        # Неделю не подтверждал — цен нет, но магазин на месте; скрыл администратор — магазина нет
        self.run_sql("UPDATE offers SET updated_at = datetime('now', '-8 days') WHERE platform_id = ?", platform)
        self.assertEqual(self.request(path)[1]['offers'], [])
        self.request(f'/api/admin/sellers/{number}', {'decision': 'paused', 'note': 'Жалоба'}, self.admin)
        self.assertEqual([self.request(path, cookie=self.buyer)[0], self.go(f'{path}/chat', self.buyer)[0]], [404, 404])

    def test_contacts_from_the_shop_page_are_counted_apart_from_products(self):
        platform = self.seller()
        path = f"/api/shops/{platform.split('-')[1]}"
        self.request('/api/seller/offers/q01', {'price': 60000}, self.member, 'PUT')
        status, headers = self.go(f'{path}/chat?lang=uz', self.buyer)
        self.assertEqual(status, 302)
        self.assertTrue(headers['Location'].startswith('https://t.me/sklad_test?text=Assalomu'), headers['Location'])
        self.assertEqual(self.request(f'{path}/call', cookie=self.buyer, method='POST', headers={'User-Agent': 'Mozilla/5.0 Test'})[0], 204)
        # Гостю контакты не открываются и по прямой ссылке: она ведёт на страницу
        self.assertEqual(self.go(f'{path}/chat?lang=en')[1]['Location'], f"/en/shop/{platform.split('-')[1]}")
        self.assertEqual(self.go(f'/api/go/q01/{platform}?lang=<b>')[1]['Location'], '/ru/product/q01')
        mine = self.request('/api/seller', cookie=self.member)[1]
        self.assertEqual((mine['shopContacts'], mine['offers'][0]['contacts'], mine['days'][-1]['count']), (2, 0, 2))
        row = next(s for s in self.request('/api/admin/sellers', cookie=self.admin)[1]['sellers'] if f"seller-{s['id']}" == platform)
        self.assertEqual(row['contacts'], 2)
        self.assertEqual(self.request('/api/stats/full?days=30', cookie=self.admin)[0], 200)

    def test_old_database_learns_contacts_without_a_product_and_keeps_every_click(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
        self.addCleanup(sys.path.pop, 0)
        import db
        with tempfile.TemporaryDirectory() as tmp:
            conn = sqlite3.connect(Path(tmp) / 'old.db')
            conn.row_factory = sqlite3.Row
            self.addCleanup(conn.close)
            conn.executescript(db.SCHEMA.replace('product_id  TEXT    REFERENCES products(id) ON DELETE CASCADE,\n    platform_id TEXT    NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,\n    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,\n    price',
                                                 'product_id  TEXT    NOT NULL REFERENCES products(id) ON DELETE CASCADE,\n    platform_id TEXT    NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,\n    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,\n    price'))
            conn.execute('PRAGMA foreign_keys = OFF')  # товаров и магазинов в этой базе нет
            required = lambda: [r['notnull'] for r in conn.execute('PRAGMA table_info(outbound_clicks)') if r['name'] == 'product_id']
            rows = lambda: [tuple(r) for r in conn.execute('SELECT id, product_id, platform_id, price, source, created_at FROM outbound_clicks ORDER BY id')]
            self.assertEqual(required(), [1])
            conn.executemany("INSERT INTO outbound_clicks (id, product_id, platform_id, price, source) VALUES (?, 't01', 'uzum', 100, 'buy')", [(3,), (41,)])
            conn.commit()
            before = rows()
            for _ in range(2):  # второй запуск ничего не меняет
                with conn:
                    db.migrate(conn)
                self.assertEqual((required(), rows()), ([0], before))
            conn.execute("INSERT INTO outbound_clicks (platform_id) VALUES ('uzum')")
            self.assertEqual(rows()[-1][0], 42)

    def test_suggested_product_appears_only_after_approval(self):
        platform = self.seller()
        idea = {'title': 'Плитка 30×30', 'category_id': 'qurilish', 'price': 95000, 'photo': self.PHOTO}
        self.assertEqual(self.request('/api/seller/suggest', {**idea, 'photo': ''}, self.member)[0], 422)
        sent = self.request('/api/seller/suggest', idea, self.member)[1]['suggestions'][0]
        self.assertEqual((sent['status'], self.request(sent['photo'])[0]), ('pending', 404))
        count = len(self.request('/api/products')[1]['products'])
        self.assertEqual(self.request('/api/admin/sellers', cookie=self.admin)[1]['waiting'], 1)
        path = f"/api/admin/suggestions/{sent['id']}"
        decision = {'decision': 'approved', 'brand': 'Kerama', 'title_ru': 'Плитка настенная 30×30', 'title_uz': 'Plitka 30×30', 'title_en': '', 'category_id': 'qurilish'}
        self.assertEqual(self.request(path, decision, self.admin)[0], 422)
        self.assertEqual(len(self.request('/api/products')[1]['products']), count)
        self.assertEqual(self.request(path, {**decision, 'title_en': 'Wall tile 30×30'}, self.admin)[0], 200)
        self.assertEqual(self.request(path, {'decision': 'rejected'}, self.admin)[0], 409)
        added = self.request('/api/products')[1]['products'][-1]
        self.assertEqual((added['brand'], added['title']['ru'], added['minPrice'], added['availability']),
                         ('Kerama', 'Плитка настенная 30×30', 95000, [{'platform': platform, 'inStock': True}]))
        status, _, headers = self.request(added['image'])
        self.assertEqual((status, headers['Content-Type']), (200, 'image/jpeg'))
        self.assertIn('max-age', headers['Cache-Control'])
        self.assertEqual(self.request(f"/api/products/{added['id']}/details")[0], 200)

    def run_sql(self, sql, *args):
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute(sql, args)

    def test_concurrent_requests_preserve_user_isolation(self):
        def write(i):
            cookie=self.member if i%2 else self.other
            return self.request('/api/tracked',{'product_id':'t03','target_price':111 if i%2 else 222},cookie)[0]
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            self.assertEqual(list(pool.map(write,range(30))),[200]*30)
        for cookie,price in [(self.member,111),(self.other,222)]:
            rows=self.request('/api/tracked',cookie=cookie)[1]['tracked']
            self.assertEqual(next(r['target_price'] for r in rows if r['product_id']=='t03'),price)

    def test_logout_revokes_cookie(self):
        status,_,headers=self.request('/api/auth/login',{'email':'person2@example.com','password':'TestPassword123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        self.assertEqual(self.request('/api/auth/logout',{},cookie)[0],200)
        self.assertEqual(self.request('/api/auth/me',cookie=cookie)[0],401)

    def test_password_change_revokes_other_sessions(self):
        sessions=[]
        for _ in range(2):
            status,_,headers=self.request('/api/auth/login',{'email':'person2@example.com','password':'TestPassword123'})
            self.assertEqual(status,200)
            sessions.append(headers['Set-Cookie'].split(';')[0])
        self.assertEqual(self.request('/api/profile/password',{'current_password':'TestPassword123','new_password':'ChangedPassword123'},sessions[0])[0],200)
        self.assertEqual(self.request('/api/auth/me',cookie=sessions[0])[0],200)
        self.assertEqual(self.request('/api/auth/me',cookie=sessions[1])[0],401)
        self.assertEqual(self.request('/api/profile/password',{'current_password':'ChangedPassword123','new_password':'TestPassword123'},sessions[0])[0],200)

    def test_demo_users_do_not_replace_existing_accounts(self):
        with closing(sqlite3.connect(self.db)) as conn:
            before=conn.execute('SELECT * FROM users ORDER BY id').fetchall()
        subprocess.run([sys.executable,'seed_demo.py'],cwd=ROOT/'backend',env=self.env,check=True,stdout=subprocess.DEVNULL)
        with closing(sqlite3.connect(self.db)) as conn:
            self.assertEqual(before,conn.execute('SELECT * FROM users ORDER BY id').fetchall())

    def test_min_price_is_open_and_is_the_cheapest_in_stock_offer(self):
        with closing(sqlite3.connect(self.db)) as conn:
            expected = dict(conn.execute(
                "SELECT product_id, MIN(price) FROM offers WHERE in_stock=1 GROUP BY product_id"))
        for cookie in (None, self.member):
            for p in self.request('/api/products', cookie=cookie)[1]['products']:
                self.assertEqual(p['minPrice'], expected.get(p['id']), p['id'])
        for p in self.request('/api/products')[1]['products']:
            self.assertEqual((p['offers'], p['history']), ([], []))

    def test_min_price_is_null_without_stock(self):
        def cleanup():
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute("DELETE FROM offers WHERE product_id='zz-nostock'")
                conn.execute("DELETE FROM products WHERE id='zz-nostock'")
        self.addCleanup(cleanup)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("INSERT INTO products (id, category_id, brand, title_ru, title_uz, title_en, image) "
                         "VALUES ('zz-nostock','mebel','Test','Нет','Yoq','None','/assets/img/logo.png')")
            conn.execute("INSERT INTO offers (product_id, platform_id, price, in_stock) VALUES ('zz-nostock','uzum',100,0)")
        product = next(p for p in self.request('/api/products')[1]['products'] if p['id'] == 'zz-nostock')
        self.assertIsNone(product['minPrice'])
        self.assertEqual(product['offersCount'], 1)

    def test_guest_availability_does_not_reveal_price_order(self):
        with closing(sqlite3.connect(self.db)) as conn:
            names = dict(conn.execute("SELECT id, name FROM platforms"))
            by_price = {}
            for pid, plat in conn.execute("SELECT product_id, platform_id FROM offers ORDER BY price"):
                by_price.setdefault(pid, []).append(plat)
        guest = {p['id']: [a['platform'] for a in p['availability']]
                 for p in self.request('/api/products')[1]['products']}
        for pid, plats in guest.items():
            self.assertEqual(plats, sorted(plats, key=lambda x: names[x].casefold()), pid)
        self.assertTrue(any(guest[pid] != by_price[pid] for pid in guest if pid in by_price))
        for p in self.request('/api/products', cookie=self.member)[1]['products']:
            prices = [o['price'] for o in p['offers']]
            self.assertEqual(prices, sorted(prices), p['id'])
            self.assertEqual([a['platform'] for a in p['availability']], [o['platform'] for o in p['offers']])

    def test_single_product_matches_list_and_keeps_the_gate(self):
        listed = {p['id']: p for p in self.request('/api/products')[1]['products']}
        status, body, _ = self.request('/api/products/f01')
        self.assertEqual(status, 200)
        self.assertFalse(body['unlocked'])
        self.assertEqual(body['product'], listed['f01'])
        self.assertEqual((body['product']['offers'], body['product']['history']), ([], []))
        status, member, _ = self.request('/api/products/f01', cookie=self.member)
        self.assertTrue(member['unlocked'])
        self.assertTrue(member['product']['offers'])
        self.assertTrue(member['product']['history'])

    def test_single_product_unknown_or_odd_id_is_404(self):
        for pid in ('nope', '%00', 'x' * 500, "f01'--"):
            self.assertEqual(self.request(f'/api/products/{pid}')[0], 404, pid)

    def bundle(self, unlocked):
        code = ("import json, ai, db\n"
                f"print(json.dumps(ai.generate_bundle(db.connect(), 'диван', 50000000, 'mebel', 'ru', unlocked={unlocked})))")
        out = subprocess.run([sys.executable, '-c', code], cwd=ROOT/'backend', env=self.env,
                             check=True, capture_output=True, text=True).stdout
        return json.loads(out.strip().splitlines()[-1])

    def test_bundle_builder_does_not_name_the_cheapest_shop_to_guests(self):
        guest, member = self.bundle(False), self.bundle(True)
        self.assertTrue(guest['items'])
        for item in guest['items']:
            self.assertIsNone(item['platform'])
            self.assertIsNone(item['price'])
        self.assertTrue(all(item['platform'] and item['price'] for item in member['items']))

    def kit(self, query, budget=None, **extra):
        status, body, _ = self.request('/api/ai/bundle-builder', {'query': query, 'budget': budget, 'explain': False, **extra}, cookie=self.member)
        self.assertEqual(status, 200, body)
        return [item['id'] for item in body['items']], body

    def test_kit_matches_the_room_and_fits_the_budget(self):
        kitchen, body = self.kit('Техника для кухни', 15_000_000)
        self.assertEqual(set(kitchen), {'t07', 't12', 't05', 'q08'})
        self.assertLessEqual(body['total_price'], 15_000_000)
        self.assertEqual(body['rationale'], '')
        for query in ('oshxona texnikasi', 'kitchen appliances'):
            self.assertEqual(self.kit(query, 15_000_000)[0], kitchen, query)
        self.assertEqual(set(self.kit('Мебель для спальни', 15_000_000)[0]), {'f02', 'f10', 'f03', 'f06'})
        # Телевизор — это телевизор, а не тумба под него; диван в гостиной главный
        self.assertEqual(set(self.kit('Гостиная', 16_000_000)[0]), {'f01', 't04', 'f09', 'f08'})
        self.assertIn('f01', self.kit('Гостиная под ключ', 12_000_000)[0])
        self.assertTrue(all(pid.startswith('q') for pid in self.kit('Ремонт спальни', 8_000_000)[0]))

    def test_kit_is_empty_when_the_asked_item_is_missing_or_too_expensive(self):
        for query, budget in (('холодильник', 5_000_000), ('телефон', 10_000_000), ('космический корабль', None)):
            ids, body = self.kit(query, budget)
            self.assertEqual(ids, [], query)
            self.assertTrue(body['rationale'], query)

    def test_showcase_shows_percents_and_no_closed_price(self):
        status, body, _ = self.request('/api/showcase')
        self.assertEqual(status, 200)
        members = {p['id']: p for p in self.request('/api/products', cookie=self.member)[1]['products']}
        shown = {o['platform']: o['over'] for o in body['featured']['offers']}
        offers = [o for o in members[body['featured']['id']]['offers'] if o['inStock']]
        self.assertEqual(shown, {o['platform']: round((o['price'] / offers[0]['price'] - 1) * 100) for o in offers})
        self.assertEqual(min(shown.values()), 0)
        self.assertEqual(len(body['more']), 3)
        self.assertTrue(all(set(m) == {'id', 'over'} and m['over'] > 0 for m in body['more']))
        self.assertNotIn(body['featured']['id'], [m['id'] for m in body['more']])
        # сумм в ответе нет, кроме бюджетов готовых комплектов
        prices = {str(o['price']) for p in members.values() for o in p['offers']}
        budgets = {str(k['budget']) for k in body['kits']}
        self.assertFalse(set(re.findall(r'\d+', json.dumps(body))) & (prices - budgets))
        self.assertEqual([len(k['ids']) for k in body['kits']], [4, 4, 4])

    def test_demo_flag_follows_the_setting(self):
        self.assertTrue(self.request('/api/health')[1]['demo'])
        self.assertTrue(self.request('/api/catalog')[1]['demo'])
        log = Path(self.tmp.name) / 'nodemo.log'
        proc, base = start_server({**self.env, 'ARZONOL_DEMO': '0'}, log)
        self.addCleanup(lambda: (proc.terminate(), proc.wait(timeout=10)))
        for path in ('/api/health', '/api/catalog'):
            with urllib.request.urlopen(base + path, timeout=10) as response:
                self.assertIs(json.loads(response.read())['demo'], False, path)

    def test_z_auth_rate_limit(self):
        statuses=[self.request('/api/auth/login',{'email':'nobody@example.com','password':'wrong'})[0] for _ in range(22)]
        self.assertIn(429,statuses)


class DemoMonthsTests(unittest.TestCase):
    """График цены в демо кончается текущим месяцем, а настоящая история не сдвигается."""

    def run_code(self, code, demo='1'):
        env = {**os.environ, 'ARZONOL_DEMO': demo, 'ARZONOL_LOAD_ENV': '0'}
        done = subprocess.run([sys.executable, '-c', 'import json; from datetime import date; from catalog_routes import up_to_now; '
                               'h=lambda *d: [{"date": x, "price": 1} for x in d]; ' + code],
                              cwd=ROOT/'backend', capture_output=True, text=True, env=env)
        self.assertEqual(done.returncode, 0, done.stderr)
        return json.loads(done.stdout)

    def test_history_comes_down_to_a_lower_price_only_in_this_month(self):
        code = 'from catalog_routes import down_to_lowest; o=lambda p, s=True: {"price": p, "inStock": s}; now=date.today().isoformat()[:7]; ' \
               'g=lambda d, *of: [x["price"] for x in down_to_lowest([{"date": "2025-01", "price": 90}, {"date": d, "price": 100}], list(of))]; ' \
               'print(json.dumps([g(now, o(80)), g(now, o(80, False)), g(now, o(120)), g("2025-02", o(80))]))'
        self.assertEqual(self.run_code(code, demo='0'), [[90, 80], [90, 100], [90, 100], [90, 100]])

    def test_history_ends_with_the_current_month(self):
        code = 'print(json.dumps([[x["date"] for x in up_to_now(h(*d), date(2026, 12, 24))] for d in ' \
               '(["2025-11","2025-12","2026-02"], ["2026-11","2026-12"], ["2026-02-01","2026-02-26"], [])]))'
        self.assertEqual(self.run_code(code), [['2026-09', '2026-10', '2026-12'], ['2026-11', '2026-12'], ['2026-02-01', '2026-02-26'], []])
        self.assertEqual(self.run_code(code, demo='0')[0], ['2025-11', '2025-12', '2026-02'])


class DemoSnapshotTests(unittest.TestCase):
    def test_snapshot_for_the_serverless_demo_is_fresh(self):
        """Каталог или подбор изменились — снимок пора переписать: python3 backend/demo_snapshot.py"""
        code = "import json, sys; from demo_snapshot import snapshot, path_of; " \
               "print('::' + json.dumps([n for n, text in snapshot().items() if path_of(n).read_text(encoding='utf-8') != text]))"
        done = subprocess.run([sys.executable, '-c', code], cwd=ROOT/'backend', capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(json.loads(done.stdout.split('::')[-1]), [])


if __name__ == '__main__': unittest.main()


class GuestVerdictOrderTests(unittest.TestCase):
    """Гостевой вердикт сравнения не передаёт модели магазины в порядке цены."""

    def test_guest_platforms_are_sorted_by_name(self):
        sys.path.insert(0, str(ROOT / 'backend'))
        import ai
        from db import VIEWS
        seen = []
        db = sqlite3.connect(':memory:')
        db.row_factory = sqlite3.Row
        db.executescript("""
            CREATE TABLE products (id TEXT, brand TEXT, title_ru TEXT, rating REAL, reviews INT);
            CREATE TABLE platforms (id TEXT, name TEXT, kind TEXT DEFAULT 'shop', status TEXT DEFAULT 'active');
            CREATE TABLE offers (product_id TEXT, platform_id TEXT, price INT, in_stock INT, delivery INT, updated_at TEXT);
            INSERT INTO products VALUES ('a','A','Альфа',4.5,3),('b','B','Бета',4.1,2);
            INSERT INTO platforms (id, name) VALUES ('z','Zood'),('u','Uzum'),('o','Olcha');
            INSERT INTO offers (product_id, platform_id, price, in_stock, delivery) VALUES ('a','z',100,1,1),('a','o',300,1,1),('a','u',200,1,1),
                                      ('b','u',50,1,1),('b','z',70,1,1);
        """ + VIEWS)
        original = ai.ask
        ai.ask = lambda messages, **kw: seen.append(messages[1]['content']) or '{}'
        try:
            ai.generate_comparison_verdict(db, ['a', 'b'], 'ru', unlocked=False)
            ai.generate_comparison_verdict(db, ['a', 'b'], 'ru', unlocked=True)
        finally:
            ai.ask = original
        guest = json.loads(seen[0].split('\n', 1)[1])
        member = json.loads(seen[1].split('\n', 1)[1])
        self.assertEqual(guest[0]['platforms'], ['Olcha', 'Uzum', 'Zood'])
        self.assertNotIn('min_price', guest[0])
        self.assertEqual(member[0]['platforms'], ['Zood', 'Uzum', 'Olcha'])


class AssistantContextTests(unittest.TestCase):
    """Помощник видит товары, о которых идёт разговор, и понимает слова с окончаниями."""

    @classmethod
    def setUpClass(cls):
        sys.path.insert(0, str(ROOT / 'backend'))
        cls.db = sqlite3.connect(':memory:')
        cls.db.row_factory = sqlite3.Row
        cls.db.execute('CREATE TABLE products (id TEXT, brand TEXT, title_ru TEXT, title_uz TEXT, title_en TEXT, reviews INT)')
        cls.db.executemany('INSERT INTO products VALUES (?,?,?,?,?,?)', [
            ('fridge', 'Samsung', 'Холодильник Side-by-Side', 'Muzlatkich Side-by-Side', 'Side-by-Side fridge', 10),
            ('chair', 'Ergo', 'Кресло офисное', 'Ofis kreslosi', 'Office armchair', 5),
            ('paint', 'Tikkurila', 'Краска интерьерная', 'Ichki bo‘yoq', 'Interior paint', 90),
        ])

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def test_word_endings_do_not_hide_the_product(self):
        import ai
        self.assertEqual(ai._pick_products(self.db, 'Что взять для офиса?', None), ['chair'])

    def test_products_from_earlier_questions_stay_in_the_context(self):
        import ai
        picked = ai._pick_products(self.db, 'А что для офиса?', None, earlier='Посоветуйте холодильник')
        self.assertEqual(picked, ['chair', 'fridge'])

    def test_empty_model_reply_is_an_error_and_not_a_blank_bubble(self):
        import ai, io
        original = ai.urllib.request.urlopen
        ai.urllib.request.urlopen = lambda *a, **kw: io.BytesIO(b'{"choices":[{"message":{"content":null}}]}')
        try:
            with self.assertRaises(RuntimeError):
                ai.ask([{'role': 'user', 'content': 'x'}])
        finally:
            ai.urllib.request.urlopen = original
