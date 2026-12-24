import type { Lang } from './i18n/index.ts';

/* Тексты окна отслеживания. Старые (alert.subtitle, alert.success) обещали прислать
   уведомление и просили Telegram или почту, а отправки нет: сработавшую цель показывают
   главная и кабинет. Лежат рядом с окном, а не в словаре: оно грузится при открытии */
export interface AlertText {
	title: string;
	sub: string;
	now: string;
	saved: string;
	reached: string;
}

export const ALERT: Record<Lang, AlertText> = {
	ru: {
		title: 'Какую цену ждёте?',
		sub: 'Когда товар подешевеет до неё, покажем это на главной и в личном кабинете',
		now: 'Сейчас самая низкая цена {sum}',
		saved: 'Цена сохранена. Когда товар подешевеет до неё, вы увидите это на сайте',
		reached: 'Товар уже стоит столько или дешевле'
	},
	uz: {
		title: 'Qanday narxni kutyapsiz?',
		sub: "Tovar shu narxgacha arzonlashsa, buni bosh sahifada va shaxsiy kabinetda ko'rsatamiz",
		now: 'Hozir eng past narx {sum}',
		saved: "Narx saqlandi. Tovar shu narxgacha arzonlashsa, buni saytda ko'rasiz",
		reached: "Tovar hozirning o'zida shu narxda yoki undan arzon"
	},
	en: {
		title: 'What price are you waiting for?',
		sub: 'When the product drops that low, we will show it on the home page and in your account',
		now: 'The lowest price now is {sum}',
		saved: 'Price saved. When the product drops that low, you will see it on the site',
		reached: 'The product already costs this much or less'
	}
};
