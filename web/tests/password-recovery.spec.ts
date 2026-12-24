import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from './fixtures.ts';

/* «Забыли пароль?»: код из письма, новый пароль, вход. Письма ловит start-api.mjs.
   Свой адрес у каждого теста: с одного сервер пускает 20 раз за десять минут */
const part = () => Math.floor(Math.random() * 254) + 1;
test.beforeEach(({ context }) => context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${part()}.${part()}.${part()}` }));

const newEmail = () => `recover-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

function codeFor(address: string): string {
	const lines = readFileSync(join(tmpdir(), 'arzonol-e2e-mail.jsonl'), 'utf8').trim().split('\n').filter(Boolean);
	const last = lines.map((line) => JSON.parse(line) as { to: string; raw: string }).findLast((letter) => letter.to === address);
	const body = Buffer.from(last?.raw.split('\r\n\r\n')[1] ?? '', 'base64').toString();
	return body.match(/\d{6}/)?.[0] ?? '';
}

async function openLogin(page: Page, lang = 'ru') {
	await page.goto(`/${lang}`);
	await page.locator('#auth-actions [data-auth=login]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
}

test('a code from the letter sets a new password and signs in', async ({ page }) => {
	const email = newEmail();
	expect((await page.request.post('/api/auth/register', { data: { email, password: 'forgotten1', name: 'Алишер' } })).status()).toBe(200);
	await page.context().clearCookies();

	await openLogin(page);
	await page.fill('#auth-email', email);
	await page.locator('#auth-forgot').click();
	// Почту второй раз не спрашиваем
	await expect(page.locator('#recovery-email')).toHaveValue(email);
	await expect(page.locator('#auth-title')).toHaveText('Новый пароль');
	await page.locator('#recovery-submit').click();

	await expect(page.locator('#recovery-code')).toBeFocused();
	await expect(page.locator('#auth-subtitle')).toContainText(email);
	await expect(page.locator('#recovery-again')).toBeDisabled();
	await expect(page.locator('#recovery-again')).toContainText(/через \d+ с/);

	const code = codeFor(email);
	expect(code).toMatch(/^\d{6}$/);
	await page.fill('#recovery-code', String((Number(code) + 1) % 1e6).padStart(6, '0'));
	await page.fill('#recovery-password', 'remember2');
	await page.locator('#recovery-submit').click();
	await expect(page.locator('#recovery-error')).toContainText('Код не подошёл');
	// Скопированный с пробелом код принимается, введённый пароль остаётся на месте
	await page.fill('#recovery-code', `${code.slice(0, 3)} ${code.slice(3)}`);
	await expect(page.locator('#recovery-code')).toHaveValue(code);
	await expect(page.locator('#recovery-password')).toHaveValue('remember2');
	await page.locator('#recovery-submit').click();

	await expect(page.locator('#auth-modal')).toBeHidden();
	await expect(page.locator('#toast')).toContainText('Пароль изменён');
	await expect(page.locator('#user-menu-btn')).toContainText('Алишер');
	const login = (password: string) => page.request.post('/api/auth/login', { data: { email, password } });
	expect((await login('forgotten1')).status()).toBe(401);
	expect((await login('remember2')).status()).toBe(200);
});

test('the link belongs to signing in; one can go back or enter a code received earlier', async ({ page }) => {
	await openLogin(page, 'uz');
	await page.locator('#tab-auth-register').click();
	await expect(page.locator('#auth-forgot')).toHaveCount(0);
	await page.locator('#tab-auth-login').click();
	await page.locator('#auth-forgot').click();
	// Без почты код вводить не к чему
	await page.locator('#recovery-have-code').click();
	await expect(page.locator('#recovery-email')).toBeVisible();
	await page.fill('#recovery-email', 'someone@example.com');
	await page.locator('#recovery-have-code').click();
	await expect(page.locator('#recovery-code')).toBeFocused();
	await expect(page.locator('#recovery-again')).toBeEnabled();
	await page.locator('#recovery-back').click();
	await expect(page.locator('#auth-email')).toHaveValue('someone@example.com');
	// Заново открытое окно — снова вход
	await page.locator('#auth-forgot').click();
	await page.keyboard.press('Escape');
	await expect(page.locator('#auth-modal')).toBeHidden();
	await page.locator('#auth-actions [data-auth=login]').click();
	await expect(page.locator('#auth-password')).toBeVisible();
});

test('a letter that was not sent is explained', async ({ page }) => {
	await page.route('**/api/auth/forgot', (route) => route.fulfill({ status: 502, json: { detail: 'x' } }));
	await openLogin(page, 'en');
	await page.locator('#auth-forgot').click();
	await page.fill('#recovery-email', 'someone@example.com');
	await page.locator('#recovery-submit').click();
	await expect(page.locator('#recovery-error')).toHaveText(/email wasn’t sent/);
	await expect(page.locator('#recovery-submit')).toBeEnabled();
});
