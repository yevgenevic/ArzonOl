import type { Lang } from '../i18n/index.ts';

/* «Как это работает». Отдельно от словаря: его грузит каждая страница, а эти тексты
   нужны только главной. Заголовок блока остался в словаре — он есть и в подвале */
type Step = { title: string; text: string };

export const HOW: Record<Lang, { find: Step; compare: Step; buy: Step; track: Step }> = {
	ru: {
		find: { title: "Найдите товар", text: "Введите название или бренд либо выберите категорию" },
		compare: { title: "Сравните магазины", text: "Цена, наличие и срок доставки каждого магазина в одном списке" },
		buy: { title: "Купите там, где дешевле", text: "Кнопка ведёт прямо на товар в магазине, оплата и доставка там" },
		track: { title: "Не спешите с покупкой?", text: "Нажмите колокольчик у товара и укажите свою цену. Когда товар подешевеет до неё, вы увидите это на сайте" }
	},
	uz: {
		find: { title: "Tovarni toping", text: "Nomi yoki brendini yozing yoki bo'limni tanlang" },
		compare: { title: "Do'konlarni solishtiring", text: "Har bir do'kondagi narx, mavjudlik va yetkazib berish muddati bitta ro'yxatda" },
		buy: { title: "Arzonroq joydan xarid qiling", text: "Tugma to'g'ridan-to'g'ri do'kondagi tovarga olib boradi, to'lov va yetkazib berish o'sha yerda" },
		track: { title: "Xaridga shoshilmayapsizmi?", text: "Tovardagi qo'ng'iroqchani bosing va o'z narxingizni yozing. Tovar shu narxgacha arzonlashsa, buni saytda ko'rasiz" }
	},
	en: {
		find: { title: "Find a product", text: "Type a name or a brand, or choose a category" },
		compare: { title: "Compare the shops", text: "Price, stock and delivery time of every shop in one list" },
		buy: { title: "Buy where it is cheaper", text: "The button opens the product in the shop, where you pay and arrange delivery" },
		track: { title: "Not in a hurry?", text: "Tap the bell on a product and set your price. When it drops that low, you will see it on the site" }
	}
};
