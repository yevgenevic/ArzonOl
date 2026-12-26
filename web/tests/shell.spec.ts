import { expect, test } from './fixtures.ts';
import { CONTACTS, contactLinks } from '../src/lib/contacts.ts';

const CONTACTS_COLUMNS = contactLinks(CONTACTS).length ? 3 : 2;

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
		expect(html.match(/<symbol /g)).toHaveLength(33);
		expect(html).not.toMatch(/data-i18n/);
	});
}

test('header marks home as active and links the logo to the language root', async ({ page }) => {
	await page.goto('/uz');
	await expect(page.locator('#topnav-cats .topnav__link.is-active')).toHaveText('Bosh sahifa');
	await expect(page.locator('#topnav-cats .topnav__link')).toHaveCount(4);
	await expect(page.locator('.topnav__logo')).toHaveAttribute('href', '/uz');
	// Ссылок-заглушек в подвале нет: каталог и помощь, контакты — только когда они заданы
	await expect(page.locator('footer.footer .footer__col')).toHaveCount(CONTACTS_COLUMNS);
	await expect(page.locator('footer.footer a[href="#"]')).toHaveCount(0);
});

test('every footer link leads to an existing page or block', async ({ page, request }) => {
	await page.goto('/ru');
	const links = await page.locator('footer.footer .footer__col a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
	expect(links).toHaveLength(10);
	for (const link of links) {
		const [path, id] = link.split('#');
		const answer = await request.get(path);
		expect(answer.status(), link).toBe(200);
		if (id) expect(await answer.text(), link).toContain(`id="${id}"`);
	}
	// С другой страницы ссылка приводит к самому блоку вопросов
	await page.goto('/ru/category/mebel');
	await expect(page.locator('footer.footer .footer__col')).toHaveCount(0);
	await page.locator('footer.footer .footer__base a[href$="#faq"]').click();
	await expect(page).toHaveURL(/\/ru#faq$/);
	await expect(page.locator('#faq-title')).toBeInViewport();
});

test('bottom bar exists only on phones and has five tabs', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/ru');
	await expect(page.locator('#rail')).toBeVisible();
	await expect(page.locator('#rail .rail__link')).toHaveCount(5);
	// Подвал доходит до низа страницы, а его последняя строка не прячется под панелью
	const end = await page.evaluate(() => {
		scrollTo(0, document.documentElement.scrollHeight);
		const bottom = (s: string) => document.querySelector(s)!.getBoundingClientRect().bottom;
		return { gap: innerHeight - bottom('footer.footer'), text: bottom('.footer__base'), rail: document.querySelector('#rail')!.getBoundingClientRect().top };
	});
	expect(Math.abs(end.gap)).toBeLessThanOrEqual(1);
	expect(end.text).toBeLessThanOrEqual(end.rail);
	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(page.locator('#rail')).toBeHidden();
});
