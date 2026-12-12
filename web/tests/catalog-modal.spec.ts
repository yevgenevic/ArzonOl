import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });
test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('arzonol:cookies', '"reject"'));
	await page.goto('/ru');
});

test('opens from the bottom bar, traps focus, closes on Escape and gives focus back', async ({ page }) => {
	const modal = page.locator('#catalog-modal');
	await expect(modal).toBeHidden();
	await page.locator('#rail [data-open-catalog]').focus();
	await page.keyboard.press('Enter');
	await expect(modal).toBeVisible();
	await expect(modal).toHaveClass(/is-open/);
	await expect(modal).toHaveAttribute('aria-modal', 'true');
	await expect(page.locator('.shell')).toHaveAttribute('inert', '');
	await expect(page.locator('#topnav')).toHaveAttribute('inert', '');
	await expect(page.locator('body')).toHaveClass(/no-scroll/);
	await expect(modal.locator('.catalog-drawer__item')).toHaveCount(3);
	await expect(modal.locator('.catalog-drawer__item').first()).toContainText('Мебель');
	for (let i = 0; i < 8; i++) {
		await page.keyboard.press('Tab');
		expect(await page.evaluate(() => document.querySelector('#catalog-modal')!.contains(document.activeElement))).toBe(true);
	}
	await page.keyboard.press('Escape');
	await expect(modal).toBeHidden();
	await expect(page.locator('.shell')).not.toHaveAttribute('inert', '');
	await expect(page.locator('body')).not.toHaveClass(/no-scroll/);
	await expect(page.locator('#rail [data-open-catalog]')).toBeFocused();
});

test('choosing a category navigates and closes', async ({ page }) => {
	await page.click('#rail [data-open-catalog]');
	await page.click('#catalog-modal .catalog-drawer__item[data-cat="texnika"]');
	await expect(page).toHaveURL(/\/ru\/category\/texnika$/);
	await expect(page.locator('#catalog-modal')).toBeHidden();
	await expect(page.locator('.shell')).not.toHaveAttribute('inert', '');
	await expect(page.locator('#results-title')).toHaveText('Техника');
});

test('closes by the cross and by the backdrop; can be reopened right away', async ({ page }) => {
	const modal = page.locator('#catalog-modal');
	await page.click('#rail [data-open-catalog]');
	await page.click('[data-close-catalog]');
	await expect(modal).toBeHidden();
	await page.click('#rail [data-open-catalog]');
	await expect(modal).toHaveClass(/is-open/);
	await modal.click({ position: { x: 5, y: 5 } });
	await expect(modal).toBeHidden();
	await page.click('#rail [data-open-catalog]');
	await page.keyboard.press('Escape');
	await page.click('#rail [data-open-catalog]'); // повторное открытие во время ухода
	await expect(modal).toHaveClass(/is-open/);
	await expect(modal).toBeVisible();
});

test('going back in history closes the window', async ({ page }) => {
	// На телефоне плиток категорий нет: в раздел ведут кнопки под поиском
	await page.locator('#categories a.pill[data-cat="mebel"]').click();
	await expect(page).toHaveURL(/category\/mebel$/);
	await page.click('#rail [data-open-catalog]');
	await expect(page.locator('#catalog-modal')).toHaveClass(/is-open/);
	await page.goBack();
	await expect(page).toHaveURL(/\/ru$/);
	await expect(page.locator('#catalog-modal')).toBeHidden();
	await expect(page.locator('body')).not.toHaveClass(/no-scroll/);
	await expect(page.locator('.shell')).not.toHaveAttribute('inert', '');
});
