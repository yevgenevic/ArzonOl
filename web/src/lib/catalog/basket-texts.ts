import type { Lang } from '../i18n/index.ts';

/* Тексты общего итога: калькулятор ремонта и «Мои цены». Не в общем словаре: он грузится
   на каждой странице */
const ru = {
	cheapest: 'Дешевле всего: {shop}',
	total: 'Самая низкая сумма',
	totalSub: 'Если каждый товар взять там, где он дешевле',
	oneShop: 'Всё в одном магазине',
	oneShopSub: 'Красным показано, насколько дороже',
	lacks: 'Нет в наличии: {what}',
	noShop: 'Ни в одном магазине сейчас нет всего списка',
	guest: 'Весь список есть в наличии',
	show: 'Показать цены магазинов',
	less: '{name}: убавить',
	more: '{name}: добавить',
	lacksMany: 'Нет в наличии: {n} из {all}',
	amount: '{name}: количество',
	together: 'Всё вместе',
	togetherSub: 'Укажите, сколько штук или м² нужно'
};

const uz: typeof ru = {
	cheapest: 'Eng arzoni: {shop}',
	total: 'Eng past summa',
	totalSub: 'Har bir tovarni eng arzon joydan olsangiz',
	oneShop: 'Hammasi bitta do‘kondan',
	oneShopSub: 'Qizil rang qancha qimmatligini ko‘rsatadi',
	lacks: 'Hozir yo‘q: {what}',
	noShop: 'Hozir hech bir do‘konda ro‘yxat to‘liq emas',
	guest: 'Ro‘yxat to‘liq mavjud',
	show: 'Do‘kon narxlarini ko‘rish',
	less: '{name}: kamaytirish',
	more: '{name}: qo‘shish',
	lacksMany: 'Hozir yo‘q: {all} tadan {n} tasi',
	amount: '{name}: miqdori',
	together: 'Hammasi birga',
	togetherSub: 'Nechta dona yoki m² kerakligini kiriting'
};

const en: typeof ru = {
	cheapest: 'Cheapest at {shop}',
	total: 'Lowest total',
	totalSub: 'If you buy each item where it costs less',
	oneShop: 'Everything from one store',
	oneShopSub: 'Red shows how much more it costs',
	lacks: 'Out of stock: {what}',
	noShop: 'No store has the whole list right now',
	guest: 'The whole list is in stock',
	show: 'Show store prices',
	less: '{name}: one less',
	more: '{name}: one more',
	lacksMany: 'Out of stock: {n} of {all}',
	amount: '{name}: quantity',
	together: 'All together',
	togetherSub: 'Set how many pieces or m² you need'
};

export const basketTexts: Record<Lang, typeof ru> = { ru, uz, en };
