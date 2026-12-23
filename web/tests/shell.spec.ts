import { expect, test } from './fixtures.ts';

const cases = [
	{ lang: 'ru', home: 'Главная', furniture: 'Мебель' },
	{ lang: 'uz', home: 'Bosh sahifa', furniture: 'Mebel' },
	{ lang: 'en', home: 'Home', furniture: 'Furniture' }
];

for (const { lang, home, furniture } of cases) {
	test(`server html has the translated shell: ${lang}`, async ({ request }) => {
		const html = await (await request.get(`/${lang}`)).text();
		expect(html).toContain(home);
		expect(html).toContain(furniture);
		expect(html).toContain(`href="/${lang}/category/mebel"`);
		expect(html.match(/<symbol /g)).toHaveLength(31);
		expect(html).not.toMatch(/data-i18n/);
	});
}

test('header marks home as active and links the logo to the language root', async ({ page }) => {
	await page.goto('/uz');
	await expect(page.locator('#topnav-cats .topnav__link.is-active')).toHaveText('Bosh sahifa');
	await expect(page.locator('#topnav-cats .topnav__link')).toHaveCount(4);
	await expect(page.locator('.topnav__logo')).toHaveAttribute('href', '/uz');
	// Колонки ссылок-заглушек убраны: в подвале только то, что работает
	await expect(page.locator('footer.footer .footer__col')).toHaveCount(0);
	await expect(page.locator('footer.footer a[href="#"]')).toHaveCount(0);
});

test('bottom bar exists only on phones and has five tabs', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru');
	await expect(page.locator('#rail')).toBeVisible();
	await expect(page.locator('#rail .rail__link')).toHaveCount(5);
	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(page.locator('#rail')).toBeHidden();
});
