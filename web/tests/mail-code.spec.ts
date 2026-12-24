import { expect, test, type Page } from './fixtures.ts';
import { address, codeFor, signUp } from './mail.ts';

/* Коды из писем в окне входа: регистрация и «Забыли пароль?» */
test.beforeEach(({ context }) => context.setExtraHTTPHeaders({ 'x-forwarded-for': address() }));

async function openLogin(page: Page, lang = 'ru') {
	await page.goto(`/${lang}`);
	await page.locator('#auth-actions [data-auth=login]').click();
	await expect(page.locator('#auth-modal')).toHaveClass(/is-open/);
}

test('a code from the letter sets a new password and signs in', async ({ page }) => {
	const email = await signUp(page.request, 'recover', { password: 'forgotten1', name: 'Алишер' });
	await page.context().clearCookies();

	await openLogin(page);
	await page.fill('#auth-email', email);
	await page.locator('#auth-forgot').click();
	// Почту второй раз не спрашиваем
	await expect(page.locator('#mail-email')).toHaveValue(email);
	await expect(page.locator('#auth-title')).toHaveText('Новый пароль');
	await page.locator('#mail-submit').click();

	await expect(page.locator('#mail-code')).toBeFocused();
	await expect(page.locator('#auth-subtitle')).toContainText(email);
	await expect(page.locator('#mail-again')).toBeDisabled();
	await expect(page.locator('#mail-again')).toContainText(/через \d+ с/);

	const code = codeFor(email);
	expect(code).toMatch(/^\d{6}$/);
	await page.fill('#mail-code', String((Number(code) + 1) % 1e6).padStart(6, '0'));
	await page.fill('#mail-password', 'remember2');
	await page.locator('#mail-submit').click();
	await expect(page.locator('#mail-error')).toContainText('Код не подошёл');
	// Скопированный с пробелом код принимается, введённый пароль остаётся на месте
	await page.fill('#mail-code', `${code.slice(0, 3)} ${code.slice(3)}`);
	await expect(page.locator('#mail-code')).toHaveValue(code);
	await expect(page.locator('#mail-password')).toHaveValue('remember2');
	await page.locator('#mail-submit').click();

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
	await page.locator('#mail-have-code').click();
	await expect(page.locator('#mail-email')).toBeVisible();
	await page.fill('#mail-email', 'someone@example.com');
	await page.locator('#mail-have-code').click();
	await expect(page.locator('#mail-code')).toBeFocused();
	await expect(page.locator('#mail-again')).toBeEnabled();
	await page.locator('#mail-back').click();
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
	await page.fill('#mail-email', 'someone@example.com');
	await page.locator('#mail-submit').click();
	await expect(page.locator('#mail-error')).toHaveText(/email wasn’t sent/);
	await expect(page.locator('#mail-submit')).toBeEnabled();

	// То же при регистрации: человек остаётся у заполненной формы
	await page.route('**/api/auth/register', (route) => route.fulfill({ status: 502, json: { detail: 'x' } }));
	await page.locator('#mail-back').click();
	await page.locator('#tab-auth-register').click();
	await page.fill('#auth-password', 'test12345');
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-error')).toHaveText(/email wasn’t sent/);
	await expect(page.locator('#auth-email')).toHaveValue('someone@example.com');
});

test('signing up asks for the code from the letter; the email can be corrected', async ({ page }) => {
	const email = `join-${Date.now()}@example.com`;
	await page.goto('/ru/product/uglovoy-divan-milan-f01');
	await page.locator('.offers-gate [data-auth=register]').click();
	await page.fill('#auth-name', 'Алишер');
	await page.fill('#auth-email', `typo-${email}`);
	await page.fill('#auth-password', 'test12345');
	await page.locator('#auth-submit').click();
	await expect(page.locator('#auth-title')).toHaveText('Подтвердите почту');
	await expect(page.locator('#auth-subtitle')).toContainText(`typo-${email}`);
	// Ошиблись в почте: имя и пароль вводить заново не нужно
	await page.locator('#mail-back').click();
	await expect(page.locator('#auth-name')).toHaveValue('Алишер');
	await expect(page.locator('#auth-password')).toHaveValue('test12345');
	await page.fill('#auth-email', email);
	await page.locator('#auth-submit').click();
	await expect(page.locator('#mail-code')).toBeFocused();
	await expect(page.locator('#mail-password')).toHaveCount(0);
	await expect(page.locator('#mail-again')).toBeDisabled();

	// Без кода аккаунта ещё нет, цены закрыты
	const code = codeFor(email);
	expect((await page.request.post('/api/auth/login', { data: { email, password: 'test12345' } })).status()).toBe(401);
	await page.fill('#mail-code', String((Number(code) + 1) % 1e6).padStart(6, '0'));
	await page.locator('#mail-submit').click();
	await expect(page.locator('#mail-error')).toContainText('Код не подошёл');
	await expect(page.locator('.offers-gate')).toBeVisible();
	await page.fill('#mail-code', code);
	await page.locator('#mail-submit').click();
	await expect(page.locator('#auth-modal')).toBeHidden();
	await expect(page.locator('#toast')).toContainText('Цены открыты');
	await expect(page.locator('#user-menu-btn')).toContainText('Алишер');
	await expect(page.locator('.offers-gate')).toHaveCount(0);
});

test('the code can be sent once more after a minute', async ({ page }) => {
	await page.clock.install();
	const email = `again-${Date.now()}@example.com`;
	await openLogin(page);
	await page.locator('#tab-auth-register').click();
	await page.fill('#auth-email', email);
	await page.fill('#auth-password', 'test12345');
	await page.locator('#auth-submit').click();
	await expect(page.locator('#mail-again')).toBeDisabled();
	const first = codeFor(email);
	await page.clock.runFor(61_000);
	await expect(page.locator('#mail-again')).toHaveText('Отправить ещё раз');
	await page.locator('#mail-again').click();
	await expect(page.locator('#mail-again')).toBeDisabled();
	await expect.poll(() => codeFor(email)).not.toBe(first);
	await page.fill('#mail-code', codeFor(email));
	await page.locator('#mail-submit').click();
	await expect(page.locator('#auth-modal')).toBeHidden();
});
