import type { Lang } from './i18n/index.ts';

/* Тексты окна отслеживания. Письмо обещаем, только когда на сервере подключена почта;
   без неё сработавшую цель показывают главная и кабинет. Лежат рядом с окном, а не в
   словаре: оно грузится при открытии */
export interface AlertText {
	title: string;
	sub: string;
	now: string;
	saved: string;
	savedLetter: string;
	reached: string;
	letter: string;
	cabinetLetter: string;
	on: string;
	off: string;
}

export const ALERT: Record<Lang, AlertText> = {
	ru: {
		title: 'Какую цену ждёте?',
		sub: 'Когда товар подешевеет до неё, покажем это на главной и в личном кабинете',
		now: 'Сейчас самая низкая цена {sum}',
		saved: 'Цена сохранена. Когда товар подешевеет до неё, вы увидите это на сайте',
		savedLetter: 'Цена сохранена. Когда товар подешевеет до неё, пришлём письмо',
		reached: 'Товар уже стоит столько или дешевле',
		letter: 'Прислать письмо на {email}',
		cabinetLetter: 'Присылать письмо, когда товар подешевеет до вашей цены',
		on: 'Письма о ценах включены',
		off: 'Письма о ценах выключены'
	},
	uz: {
		title: 'Qanday narxni kutyapsiz?',
		sub: "Tovar shu narxgacha arzonlashsa, buni bosh sahifada va shaxsiy kabinetda ko'rsatamiz",
		now: 'Hozir eng past narx {sum}',
		saved: "Narx saqlandi. Tovar shu narxgacha arzonlashsa, buni saytda ko'rasiz",
		savedLetter: 'Narx saqlandi. Tovar shu narxgacha arzonlashsa, xat yuboramiz',
		reached: "Tovar hozirning o'zida shu narxda yoki undan arzon",
		letter: '{email} manziliga xat yuborilsin',
		cabinetLetter: 'Tovar siz aytgan narxgacha arzonlashsa, xat yuborilsin',
		on: 'Narxlar haqidagi xatlar yoqildi',
		off: "Narxlar haqidagi xatlar o'chirildi"
	},
	en: {
		title: 'What price are you waiting for?',
		sub: 'When the product drops that low, we will show it on the home page and in your account',
		now: 'The lowest price now is {sum}',
		saved: 'Price saved. When the product drops that low, you will see it on the site',
		savedLetter: 'Price saved. When the product drops that low, we will email you',
		reached: 'The product already costs this much or less',
		letter: 'Send an email to {email}',
		cabinetLetter: 'Email me when a product drops to my price',
		on: 'Price emails are on',
		off: 'Price emails are off'
	}
};
