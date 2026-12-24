import type { Lang } from '../i18n/index.ts';

/* Вопросы и ответы главной. Лежат отдельно от словаря: словарь грузит каждая
   страница, а эти тексты нужны только здесь.
   demo — добавка к ответу, пока каталог демонстрационный (refs.demo),
   mail — когда на сервере подключена почта (refs.passwordReset) */
export interface FaqItem {
	q: string;
	a: string;
	demo?: string;
	mail?: string;
}

export interface FaqText {
	askTitle: string;
	askText: string;
	ask: string;
	items: FaqItem[];
}

export const FAQ: Record<Lang, FaqText> = {
	ru: {
		askTitle: 'Выбираете товар?',
		askText: 'Помощник подскажет, где дешевле и кто быстрее доставит',
		ask: 'Спросить помощника',
		items: [
			{ q: 'ArzonOL сам продаёт товары?', a: 'Нет. Мы показываем рядом цены разных магазинов. Кнопка ведёт на товар в магазине: заказ и оплата там.' },
			{ q: 'Сколько стоит пользоваться сайтом?', a: 'Нисколько. Поиск, сравнение и отслеживание цен бесплатны.' },
			{ q: 'Зачем входить на сайт?', a: 'Без входа видна самая низкая цена на каждый товар. После входа откроются цены всех магазинов, история цены и отслеживание.' },
			{ q: 'Как узнать, что товар подешевел?', a: 'Нажмите колокольчик у товара и укажите свою цену. Когда товар подешевеет до неё, вы увидите это на сайте.', mail: 'Если захотите, пришлём и письмо.' },
			{ q: 'Кто отвечает за доставку, возврат и гарантию?', a: 'Магазин, в котором вы купили. Срок доставки мы показываем рядом с ценой, а условия возврата и гарантии смотрите на сайте магазина.' },
			{ q: 'В магазине другая цена. Какая верная?', a: 'Та, что в магазине: он мог изменить её позже, чем мы обновили данные.', demo: 'Сейчас сайт работает в демо-режиме, и цены на нём примерные.' }
		]
	},
	uz: {
		askTitle: 'Tovar tanlayapsizmi?',
		askText: "Yordamchi qayerda arzonroq va kim tezroq yetkazishini aytadi",
		ask: "Yordamchidan so'rash",
		items: [
			{ q: "ArzonOL tovarlarni o'zi sotadimi?", a: "Yo'q. Biz turli do'konlar narxini yonma-yon ko'rsatamiz. Tugma do'kondagi tovarga olib boradi: buyurtma va to'lov o'sha yerda." },
			{ q: 'Saytdan foydalanish qancha turadi?', a: "Bepul. Qidirish, taqqoslash va narxni kuzatish uchun to'lov yo'q." },
			{ q: 'Saytga kirish nima uchun kerak?', a: "Kirmasdan har bir tovarning eng past narxi ko'rinadi. Kirgandan keyin barcha do'konlar narxi, narx tarixi va kuzatuv ochiladi." },
			{ q: 'Tovar arzonlashganini qanday bilaman?', a: "Tovardagi qo'ng'iroqchani bosing va o'z narxingizni yozing. Tovar shu narxgacha arzonlashsa, buni saytda ko'rasiz.", mail: "Istasangiz, xat ham yuboramiz." },
			{ q: 'Yetkazib berish, qaytarish va kafolat uchun kim javob beradi?', a: "Siz xarid qilgan do'kon. Yetkazib berish muddatini narx yonida ko'rsatamiz, qaytarish va kafolat shartlarini esa do'kon saytida ko'ring." },
			{ q: "Do'kondagi narx boshqacha. Qaysi biri to'g'ri?", a: "Do'kondagisi: u narxni biz ma'lumotni yangilaganimizdan keyin o'zgartirgan bo'lishi mumkin.", demo: "Hozir sayt demo rejimida ishlayapti, undagi narxlar taxminiy." }
		]
	},
	en: {
		askTitle: 'Choosing a product?',
		askText: 'The assistant will tell you where it is cheaper and who delivers faster',
		ask: 'Ask the assistant',
		items: [
			{ q: 'Does ArzonOL sell products itself?', a: 'No. We show the prices of different shops side by side. The button opens the product in the shop, where you order and pay.' },
			{ q: 'How much does it cost to use the site?', a: 'Nothing. Search, comparison and price tracking are free.' },
			{ q: 'Why sign in?', a: 'Without signing in you see the lowest price of every product. After you sign in, the prices of all shops, the price history and tracking open up.' },
			{ q: 'How do I know that a product got cheaper?', a: 'Tap the bell on the product and set your price. When it drops that low, you will see it on the site.', mail: 'If you like, we will email you too.' },
			{ q: 'Who handles delivery, returns and the warranty?', a: 'The shop you bought from. We show the delivery time next to the price; see the shop’s own site for return and warranty terms.' },
			{ q: 'The shop shows a different price. Which one is right?', a: 'The one in the shop: it may have changed after we last updated our data.', demo: 'The site is running in demo mode now, and its prices are examples.' }
		]
	}
};
