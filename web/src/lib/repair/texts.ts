import type { Lang } from '../i18n/index.ts';
import type { Forms } from '../seller/words.ts';
import type { MaterialKey } from './calc.ts';

/* Тексты калькулятора ремонта. Не в общем словаре: он грузится на каждой странице */
const ru = {
	metaTitle: 'Калькулятор ремонта: сколько материалов нужно на комнату | ArzonOL',
	metaText: 'Введите размеры комнаты и узнайте, сколько купить ламината, плитки, обоев, краски и гипсокартона и в каком магазине Узбекистана это дешевле.',
	sharedTitle: 'Ремонт комнаты {length} на {width} м: что купить и где дешевле | ArzonOL',
	sharedText: '{plan}. Самая низкая сумма {sum}.',
	sub: 'Введите размеры комнаты. Посчитаем, сколько материалов купить и где это выйдет дешевле',
	examples: 'Примеры комнат',
	rooms: { bedroom: 'Спальня', kitchen: 'Кухня', bath: 'Ванная' },
	sizes: { length: 'Длина, м', width: 'Ширина, м', height: 'Высота, м' },
	range: 'От {min} до {max} м',
	doors: 'Двери',
	windows: 'Окна',
	places: { floor: 'Пол', walls: 'Стены', ceiling: 'Потолок' },
	both: 'Стены и потолок',
	tiled: 'Пол и стены',
	options: {
		floor: { laminate: 'Ламинат', tile: 'Керамогранит', none: 'Не меняем' },
		walls: { wallpaper: 'Обои', paint: 'Краска', tile: 'Плитка', none: 'Не меняем' },
		ceiling: { paint: 'Краска', drywall: 'Гипсокартон', none: 'Не меняем' }
	},
	drawing: 'Комната {length} на {width} м, высота {height} м',
	metre: '{n} м',
	area: 'Пол {floor} м², стены {walls} м²',
	list: 'Что купить',
	amounts: {
		pack: { one: '{n} упаковка', few: '{n} упаковки', other: '{n} упаковок' } as Forms,
		roll: { one: '{n} рулон', few: '{n} рулона', other: '{n} рулонов' } as Forms,
		can: { one: '{n} ведро', few: '{n} ведра', other: '{n} вёдер' } as Forms,
		sheet: { one: '{n} лист', few: '{n} листа', other: '{n} листов' } as Forms,
		piece: { one: '{n} штука', few: '{n} штуки', other: '{n} штук' } as Forms
	},
	square: '{n} м²',
	nothing: 'Выберите, что меняем: пол, стены или потолок',
	wrong: 'Проверьте размеры комнаты, и здесь появится список',
	notes: 'Как считаем',
	spare: 'Плитка, ламинат и гипсокартон с запасом 10% на подрезку, целыми упаковками',
	paper: 'Обои по всему периметру, без подгонки рисунка',
	paint: 'Краска в два слоя',
	grout: 'Затирка для шва 3 мм',
	jump: 'Смотреть список',
	extra: 'Купите отдельно: {what}. Этого в расчёте нет',
	extras: { laminate: 'подложка и плинтус', floorTile: 'плиточный клей', wallTile: 'плиточный клей', wallpaper: 'обойный клей', paint: 'грунтовка', drywall: 'направляющий профиль, подвесы, саморезы и шпаклёвка' } as Partial<Record<MaterialKey, string>>
};

const uz: typeof ru = {
	metaTitle: 'Ta’mirlash kalkulyatori: xonaga qancha material kerak | ArzonOL',
	metaText: 'Xona o‘lchamlarini kiriting va qancha laminat, koshin, oboy, bo‘yoq va gipsokarton kerakligini, O‘zbekistonning qaysi do‘konida arzonligini bilib oling.',
	sharedTitle: '{length} ga {width} m xona ta’miri: nima olish kerak va qayerda arzon | ArzonOL',
	sharedText: '{plan}. Eng past summa {sum}.',
	sub: 'Xona o‘lchamlarini kiriting. Qancha material kerakligini va qayerda arzonroq chiqishini hisoblaymiz',
	examples: 'Xona namunalari',
	rooms: { bedroom: 'Yotoqxona', kitchen: 'Oshxona', bath: 'Vannaxona' },
	sizes: { length: 'Uzunligi, m', width: 'Eni, m', height: 'Balandligi, m' },
	range: '{min} dan {max} m gacha',
	doors: 'Eshiklar',
	windows: 'Derazalar',
	places: { floor: 'Pol', walls: 'Devorlar', ceiling: 'Shift' },
	both: 'Devorlar va shift',
	tiled: 'Pol va devorlar',
	options: {
		floor: { laminate: 'Laminat', tile: 'Keramogranit', none: 'O‘zgarmaydi' },
		walls: { wallpaper: 'Oboy', paint: 'Bo‘yoq', tile: 'Koshin', none: 'O‘zgarmaydi' },
		ceiling: { paint: 'Bo‘yoq', drywall: 'Gipsokarton', none: 'O‘zgarmaydi' }
	},
	drawing: 'Xona {length} ga {width} m, balandligi {height} m',
	metre: '{n} m',
	area: 'Pol {floor} m², devorlar {walls} m²',
	list: 'Nima sotib olish kerak',
	amounts: { pack: { other: '{n} ta qadoq' }, roll: { other: '{n} ta rulon' }, can: { other: '{n} ta chelak' }, sheet: { other: '{n} ta list' }, piece: { other: '{n} dona' } },
	square: '{n} m²',
	nothing: 'Nimani o‘zgartirishni tanlang: pol, devorlar yoki shift',
	wrong: 'Xona o‘lchamlarini tekshiring, ro‘yxat shu yerda chiqadi',
	notes: 'Qanday hisoblaymiz',
	spare: 'Koshin, laminat va gipsokarton kesishga 10% zaxira bilan, butun qadoqlarda',
	paper: 'Oboy butun perimetr bo‘yicha, gulini moslashtirmasdan',
	paint: 'Bo‘yoq ikki qavat',
	grout: 'Chok qorishmasi 3 mm chok uchun',
	jump: 'Ro‘yxatni ko‘rish',
	extra: 'Alohida oling: {what}. Bular hisobga kirmagan',
	extras: { laminate: 'taglik va plintus', floorTile: 'koshin yelimi', wallTile: 'koshin yelimi', wallpaper: 'oboy yelimi', paint: 'gruntovka', drywall: 'yo‘naltiruvchi profil, osgichlar, samorezlar va shpaklyovka' }
};

const en: typeof ru = {
	metaTitle: 'Renovation calculator: how much material a room needs | ArzonOL',
	metaText: 'Enter the size of a room to see how much laminate, tile, wallpaper, paint and drywall to buy and which store in Uzbekistan costs less.',
	sharedTitle: 'Renovating a {length} by {width} m room: what to buy and where it costs less | ArzonOL',
	sharedText: '{plan}. Lowest total {sum}.',
	sub: 'Enter the size of the room. We will count how much material to buy and where it costs less',
	examples: 'Sample rooms',
	rooms: { bedroom: 'Bedroom', kitchen: 'Kitchen', bath: 'Bathroom' },
	sizes: { length: 'Length, m', width: 'Width, m', height: 'Height, m' },
	range: 'From {min} to {max} m',
	doors: 'Doors',
	windows: 'Windows',
	places: { floor: 'Floor', walls: 'Walls', ceiling: 'Ceiling' },
	both: 'Walls and ceiling',
	tiled: 'Floor and walls',
	options: {
		floor: { laminate: 'Laminate', tile: 'Porcelain tile', none: 'No change' },
		walls: { wallpaper: 'Wallpaper', paint: 'Paint', tile: 'Tile', none: 'No change' },
		ceiling: { paint: 'Paint', drywall: 'Drywall', none: 'No change' }
	},
	drawing: 'Room {length} by {width} m, {height} m high',
	metre: '{n} m',
	area: 'Floor {floor} m², walls {walls} m²',
	list: 'What to buy',
	amounts: {
		pack: { one: '{n} pack', other: '{n} packs' },
		roll: { one: '{n} roll', other: '{n} rolls' },
		can: { one: '{n} bucket', other: '{n} buckets' },
		sheet: { one: '{n} sheet', other: '{n} sheets' },
		piece: { one: '{n} piece', other: '{n} pieces' }
	},
	square: '{n} m²',
	nothing: 'Choose what to change: floor, walls or ceiling',
	wrong: 'Check the room size and the list will appear here',
	notes: 'How we count',
	spare: 'Tile, laminate and drywall with 10% to spare for cutting, in whole packs',
	paper: 'Wallpaper around the whole perimeter, without pattern matching',
	paint: 'Two coats of paint',
	grout: 'Grout for 3 mm joints',
	jump: 'See the list',
	extra: 'Buy separately: {what}. These are not in the total',
	extras: { laminate: 'underlay and skirting', floorTile: 'tile adhesive', wallTile: 'tile adhesive', wallpaper: 'wallpaper paste', paint: 'primer', drywall: 'edge profile, hangers, screws and filler' }
};

export const repairTexts: Record<Lang, typeof ru> = { ru, uz, en };
