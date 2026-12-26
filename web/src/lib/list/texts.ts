import type { Lang } from '../i18n/index.ts';
import type { Forms } from '../seller/words.ts';
import type { Problem } from './read.ts';

/* Тексты поиска по списку. Не в общем словаре: он грузится на каждой странице */
interface Texts {
	button: string;
	buttonHint: string;
	drop: string;
	release: string;
	intro: string;
	rule: string;
	privacy: string;
	pick: string;
	other: string;
	clear: string;
	sample: string;
	/* Файл образца в static/samples */
	sampleFile: string;
	example: { name: string; amount: string; rows: [string, string][] };
	metaText: string;
	found: Forms;
	/* Подпись под суммой, когда в неё вошёл не весь список */
	available: string;
	exact: string;
	similar: string;
	similarShort: string;
	similarSub: string;
	none: string;
	noneSub: string;
	line: string;
	missing: string;
	maybe: string;
	take: string;
	remove: string;
	more: string;
	choose: string;
	pack: string;
	check: string;
	cut: string;
	reading: string;
	problems: Record<Problem, { title: string; text: string }>;
}

const ru: Texts = {
	button: 'Найти товары по списку из файла',
	buttonHint: 'Найти по списку из файла: Excel, Word, CSV или текст',
	drop: 'Перетащите список сюда',
	release: 'Отпустите файл',
	intro: 'Выберите файл со списком: сайт найдёт каждый товар и покажет самую низкую цену. Подойдёт Excel, Word, CSV или обычный текст.',
	rule: 'Один товар в строке. Количество пишите рядом или в соседнем столбце.',
	privacy: 'Файл читает ваш браузер, на сайт он не загружается.',
	pick: 'Выбрать файл',
	other: 'Другой файл',
	clear: 'Убрать список',
	sample: 'Скачать образец',
	sampleFile: 'arzonol-spisok.xlsx',
	example: { name: 'Товар', amount: 'Количество', rows: [['Матрас 160×200', '1'], ['Ламинат дуб, м²', '20'], ['Цемент М400', '10 мешков']] },
	metaText: 'Выберите файл со списком товаров и узнайте, где каждый дешевле и сколько стоит всё вместе.',
	found: { one: 'Нашли {n} товар из {all}', few: 'Нашли {n} товара из {all}', many: 'Нашли {n} товаров из {all}', other: 'Нашли {n} товара из {all}' },
	available: 'Всё из этой суммы есть в наличии',
	exact: 'Нашли',
	similar: 'Похожее, проверьте',
	similarShort: 'Похожее',
	similarSub: 'Совпало не всё. В сумму эти товары не входят, пока вы их не добавите.',
	none: 'Не нашли',
	noneSub: 'Этого сейчас нет в каталоге. Попробуйте назвать товар короче или другим словом.',
	line: 'В списке: {text}',
	missing: 'Не совпало: {what}',
	maybe: 'Возможно, вы искали это',
	take: 'Добавить',
	remove: 'Убрать',
	more: 'Подходят ещё: {n}',
	choose: 'Выбрать',
	pack: '{need}: продаётся по {pack}',
	check: '{need}: проверьте количество',
	cut: 'В файле {all} строк. Показаны первые {n}.',
	reading: 'Читаем файл…',
	problems: {
		empty: { title: 'В файле нет товаров', text: 'Напишите каждый товар с новой строки и выберите файл ещё раз.' },
		big: { title: 'Файл слишком большой', text: 'Подойдёт файл до 5 МБ. Оставьте в нём только список, без картинок.' },
		many: { title: 'Файлов несколько', text: 'Выберите один файл со всем списком.' },
		type: { title: 'Такой файл не подходит', text: 'Нужен Excel (.xlsx), Word (.docx), CSV или обычный текст (.txt). Фото и PDF сайт прочитать не может.' },
		old: { title: 'Старый формат или файл под паролем', text: 'Откройте файл в Excel или Word, снимите пароль и сохраните как .xlsx или .docx.' },
		broken: { title: 'Файл не открывается', text: 'Похоже, он повреждён. Откройте его у себя, сохраните заново и выберите ещё раз.' },
		browser: { title: 'Этот браузер не читает Excel и Word', text: 'Обновите браузер или сохраните список как CSV или обычный текст.' },
		offline: { title: 'Не получилось прочитать файл', text: 'Проверьте интернет и попробуйте ещё раз.' }
	}
};

const uz: Texts = {
	button: 'Tovarlarni fayldagi ro‘yxat bo‘yicha topish',
	buttonHint: 'Fayldagi ro‘yxat bo‘yicha topish: Excel, Word, CSV yoki matn',
	drop: 'Ro‘yxatni shu yerga tashlang',
	release: 'Faylni qo‘yib yuboring',
	intro: 'Ro‘yxatli faylni tanlang: sayt har bir tovarni topib, eng past narxini ko‘rsatadi. Excel, Word, CSV yoki oddiy matn bo‘ladi.',
	rule: 'Har qatorda bitta tovar. Miqdorini yoniga yoki keyingi ustunga yozing.',
	privacy: 'Faylni brauzeringiz o‘qiydi, u saytga yuklanmaydi.',
	pick: 'Faylni tanlash',
	other: 'Boshqa fayl',
	clear: 'Ro‘yxatni o‘chirish',
	sample: 'Namunani yuklab olish',
	sampleFile: 'arzonol-royxat.xlsx',
	example: { name: 'Tovar', amount: 'Miqdori', rows: [['Matras 160×200', '1'], ['Laminat dub, m²', '20'], ['Sement M400', '10 qop']] },
	metaText: 'Tovarlar ro‘yxati yozilgan faylni tanlang: har biri qayerda arzonligini va hammasi qancha turishini bilib oling.',
	found: { other: '{all} tovardan {n} tasi topildi' },
	available: 'Shu summadagi hamma narsa mavjud',
	exact: 'Topildi',
	similar: 'O‘xshashi bor, tekshiring',
	similarShort: 'O‘xshashi',
	similarSub: 'Hammasi mos kelmadi. Siz qo‘shmaguningizcha bu tovarlar summaga kirmaydi.',
	none: 'Topilmadi',
	noneSub: 'Hozir katalogda bunday tovar yo‘q. Nomini qisqaroq yoki boshqacha yozib ko‘ring.',
	line: 'Ro‘yxatda: {text}',
	missing: 'Mos kelmadi: {what}',
	maybe: 'Balki shuni qidirgandirsiz',
	take: 'Qo‘shish',
	remove: 'Olib tashlash',
	more: 'Yana mos keladi: {n}',
	choose: 'Tanlash',
	pack: '{need}: {pack} dan sotiladi',
	check: '{need}: miqdorini tekshiring',
	cut: 'Faylda {all} qator bor. Dastlabki {n} tasi ko‘rsatilgan.',
	reading: 'Fayl o‘qilmoqda…',
	problems: {
		empty: { title: 'Faylda tovar yo‘q', text: 'Har bir tovarni yangi qatordan yozing va faylni qayta tanlang.' },
		big: { title: 'Fayl juda katta', text: '5 MB gacha fayl bo‘ladi. Unda faqat ro‘yxatni, rasmlarsiz qoldiring.' },
		many: { title: 'Fayllar bir nechta', text: 'Butun ro‘yxat yozilgan bitta faylni tanlang.' },
		type: { title: 'Bunday fayl to‘g‘ri kelmaydi', text: 'Excel (.xlsx), Word (.docx), CSV yoki oddiy matn (.txt) kerak. Sayt rasm va PDF faylni o‘qiy olmaydi.' },
		old: { title: 'Eski format yoki parolli fayl', text: 'Faylni Excel yoki Word’da oching, parolini olib tashlang va .xlsx yoki .docx qilib saqlang.' },
		broken: { title: 'Fayl ochilmayapti', text: 'U buzilganga o‘xshaydi. Faylni o‘zingizda ochib, qayta saqlang va yana tanlang.' },
		browser: { title: 'Bu brauzer Excel va Word fayllarini o‘qimaydi', text: 'Brauzerni yangilang yoki ro‘yxatni CSV yoki oddiy matn qilib saqlang.' },
		offline: { title: 'Faylni o‘qib bo‘lmadi', text: 'Internetni tekshirib, yana urinib ko‘ring.' }
	}
};

const en: Texts = {
	button: 'Find products from a list in a file',
	buttonHint: 'Find products from a file: Excel, Word, CSV or text',
	drop: 'Drop your list here',
	release: 'Release the file',
	intro: 'Choose a file with your list: the site finds each product and shows its lowest price. Excel, Word, CSV or plain text will do.',
	rule: 'One product per line. Put the quantity next to it or in the next column.',
	privacy: 'Your browser reads the file. It is not uploaded to the site.',
	pick: 'Choose a file',
	other: 'Another file',
	clear: 'Remove the list',
	sample: 'Download a sample',
	sampleFile: 'arzonol-list.xlsx',
	example: { name: 'Product', amount: 'Quantity', rows: [['Mattress 160×200', '1'], ['Oak laminate, m²', '20'], ['Cement M400', '10 bags']] },
	metaText: 'Choose a file with your shopping list and see where each item costs less and what everything costs together.',
	found: { one: 'Found {n} of {all} products', other: 'Found {n} of {all} products' },
	available: 'Everything in this total is in stock',
	exact: 'Found',
	similar: 'Similar, please check',
	similarShort: 'Similar',
	similarSub: 'Not everything matches. These are left out of the total until you add them.',
	none: 'Not found',
	noneSub: 'The catalog doesn’t have these right now. Try a shorter name or another word.',
	line: 'In your list: {text}',
	missing: 'Doesn’t match: {what}',
	maybe: 'Maybe you meant this',
	take: 'Add',
	remove: 'Remove',
	more: 'Also matching: {n}',
	choose: 'Choose',
	pack: '{need}: sold by {pack}',
	check: '{need}: check the quantity',
	cut: 'The file has {all} lines. The first {n} are shown.',
	reading: 'Reading the file…',
	problems: {
		empty: { title: 'No products in the file', text: 'Write each product on its own line and choose the file again.' },
		big: { title: 'The file is too large', text: 'Files up to 5 MB will do. Keep only the list, without pictures.' },
		many: { title: 'More than one file', text: 'Choose one file with the whole list.' },
		type: { title: 'This file won’t work', text: 'Use Excel (.xlsx), Word (.docx), CSV or plain text (.txt). The site can’t read photos and PDFs.' },
		old: { title: 'Old format or a password', text: 'Open the file in Excel or Word, remove the password and save it as .xlsx or .docx.' },
		broken: { title: 'The file doesn’t open', text: 'It looks damaged. Open it on your device, save it again and choose it once more.' },
		browser: { title: 'This browser can’t read Excel and Word', text: 'Update the browser or save the list as CSV or plain text.' },
		offline: { title: 'Couldn’t read the file', text: 'Check your internet connection and try again.' }
	}
};

export const listTexts: Record<Lang, Texts> = { ru, uz, en };
