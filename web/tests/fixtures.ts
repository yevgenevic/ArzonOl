import { test as base, type BrowserContext, type Page } from '@playwright/test';

export * from '@playwright/test';

/* Страница с сервера приходит готовой, но кнопки и поле поиска оживают чуть
   позже, когда запустятся скрипты. Шрифты теперь свои и не держат событие
   load, поэтому оно наступает раньше оживления. Здесь goto и reload любой
   страницы теста (и в отдельных контекстах тоже) дожидаются пометки
   data-hydrated на <html>, которую ставит корневой layout. Только для новой
   витрины: старая на :8100 такой пометки не ставит */
const NEW = /^http:\/\/localhost:417\d\//;

function patch(page: Page): void {
	const hydrated = async () => {
		if (NEW.test(page.url())) await page.waitForFunction(() => document.documentElement.hasAttribute('data-hydrated'));
	};
	const goto = page.goto.bind(page);
	const reload = page.reload.bind(page);
	page.goto = async (url, options) => {
		const response = await goto(url, options);
		await hydrated();
		return response;
	};
	page.reload = async (options) => {
		const response = await reload(options);
		await hydrated();
		return response;
	};
}

const watch = (context: BrowserContext) => context.on('page', patch);

export const test = base.extend<object, object>({
	context: async ({ context }, use) => {
		watch(context);
		await use(context);
	},
	browser: [
		async ({ browser }, use) => {
			const newContext = browser.newContext.bind(browser);
			browser.newContext = async (options) => {
				const context = await newContext(options);
				watch(context);
				return context;
			};
			await use(browser);
		},
		{ scope: 'worker' }
	]
});
