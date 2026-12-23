import type { Localized } from '../i18n/index.ts';
import type { Category, Product } from '../types.ts';
import { sortAndFilter, type ViewFilters } from './view.ts';

/* Состав главной — перенос из frontend/assets/js/data.js */
export const SECTIONS: readonly string[] = ['mebel', 'qurilish', 'texnika'];

export const CONSTELLATION: readonly { id: string; kind: 'bare' | 'card'; w: number }[] = [
	{ id: 'f01', kind: 'bare', w: 132 },
	{ id: 't04', kind: 'card', w: 156 },
	{ id: 'q01', kind: 'bare', w: 104 },
	{ id: 'f10', kind: 'card', w: 172 },
	{ id: 't03', kind: 'bare', w: 148 },
	{ id: 'q09', kind: 'bare', w: 96 },
	{ id: 'f04', kind: 'card', w: 164 },
	{ id: 't09', kind: 'bare', w: 120 },
	{ id: 'q03', kind: 'card', w: 144 },
	{ id: 'f05', kind: 'bare', w: 128 },
	{ id: 't01', kind: 'bare', w: 112 },
	{ id: 'q08', kind: 'card', w: 152 }
];

/* sign — чем подписана компания: вывеской, значком с названием или одним названием,
   если логотипа нет */
export interface Partner {
	id: string;
	kind: 'market' | 'brand';
	name: string;
	sign: 'word' | 'icon' | 'name';
}

export const PARTNERS: readonly Partner[] = [
	{ id: 'uzum', kind: 'market', name: 'Uzum Market', sign: 'word' },
	{ id: 'olcha', kind: 'market', name: 'Olcha.uz', sign: 'word' },
	{ id: 'texnomart', kind: 'market', name: 'Texnomart', sign: 'word' },
	{ id: 'mediapark', kind: 'market', name: 'Mediapark', sign: 'word' },
	{ id: 'asaxiy', kind: 'market', name: 'Asaxiy', sign: 'word' },
	{ id: 'idea', kind: 'market', name: 'Idea', sign: 'word' },
	{ id: 'elmakon', kind: 'market', name: 'Elmakon', sign: 'word' },
	{ id: 'zoodmall', kind: 'market', name: 'ZoodMall', sign: 'icon' },
	{ id: 'milan', kind: 'brand', name: 'Milan Mebel', sign: 'name' },
	{ id: 'artel', kind: 'brand', name: 'Artel', sign: 'word' },
	{ id: 'grohe', kind: 'brand', name: 'Grohe', sign: 'word' },
	{ id: 'knauf', kind: 'brand', name: 'Knauf', sign: 'word' },
	{ id: 'apple', kind: 'brand', name: 'Apple', sign: 'word' },
	{ id: 'samsung', kind: 'brand', name: 'Samsung', sign: 'word' },
	{ id: 'bosch', kind: 'brand', name: 'Bosch', sign: 'word' }
];

/* Сколько товаров каталога продаёт площадка или выпускает бренд */
export function partnerCount(products: Product[], { id, kind, name }: Partner): number {
	// у вошедшего вместо availability приходят сами предложения
	const shops = (p: Product) => (p.availability?.length ? p.availability : (p.offers ?? []));
	return products.filter((p) => (kind === 'brand' ? p.brand === name : shops(p).some((s) => s.platform === id))).length;
}

export interface HomeSection {
	category: Category;
	items: Product[];
}

/* Ленты главной в заданном порядке. Раздел, категории которого нет в
   справочнике, пропускается — страница от этого не падает */
export function homeSections(products: Product[], categories: Category[], filters: ViewFilters): HomeSection[] {
	return SECTIONS.flatMap((id) => {
		const category = categories.find((c) => c.id === id);
		if (!category) return [];
		return [{ category, items: sortAndFilter(products.filter((p) => p.cat === id), filters) }];
	});
}

/* «Созвездие» над заголовком; товара может не оказаться в каталоге */
export function constellation(products: Product[]): { product: Product; kind: 'bare' | 'card'; w: number }[] {
	return CONSTELLATION.flatMap(({ id, kind, w }) => {
		const product = products.find((p) => p.id === id);
		return product ? [{ product, kind, w }] : [];
	});
}

/* Плитки категорий: чьё фото стоит на плитке и что из неё можно открыть сразу.
   Подразделов у каталога нет, поэтому строка ведёт в поиск по слову q */
export interface TileLink {
	label: Localized;
	q: Localized;
}

const link = (ru: string, uz: string, en: string, qRu: string, qUz: string, qEn: string): TileLink => ({ label: { ru, uz, en }, q: { ru: qRu, uz: qUz, en: qEn } });

export const TILES: Record<string, { photo: string; links: TileLink[] }> = {
	mebel: {
		photo: 'f01',
		links: [
			link('Диваны', 'Divanlar', 'Sofas', 'диван', 'divan', 'sofa'),
			link('Шкафы', 'Shkaflar', 'Wardrobes', 'шкаф', 'shkaf', 'wardrobe'),
			link('Кровати', 'Krovatlar', 'Beds', 'кровать', 'krovat', 'double bed'),
			link('Столы', 'Stollar', 'Tables', 'стол', 'stoli', 'table')
		]
	},
	qurilish: {
		photo: 'q02',
		links: [
			link('Плитка', 'Koshin', 'Tiles', 'плитка', 'koshin', 'tile'),
			link('Ламинат', 'Laminat', 'Laminate', 'ламинат', 'laminat', 'laminate'),
			link('Краска', "Bo'yoq", 'Paint', 'краска', "bo'yoq", 'paint'),
			link('Обои', 'Oboy', 'Wallpaper', 'обои', 'oboy', 'wallpaper')
		]
	},
	texnika: {
		photo: 't02',
		links: [
			link('Холодильники', 'Muzlatkichlar', 'Refrigerators', 'холодильник', 'muzlatkich', 'refrigerator'),
			link('Стиральные машины', 'Kir yuvish mashinalari', 'Washing machines', 'стиральная', 'kir yuvish', 'washing machine'),
			link('Телевизоры', 'Televizorlar', 'TVs', 'телевизор', 'televizor', 'smart tv'),
			link('Кондиционеры', 'Konditsionerlar', 'Air conditioners', 'кондиционер', 'konditsioner', 'air conditioner')
		]
	}
};

/* Фото плитки; снятого с продажи товара может не быть — тогда первое фото категории */
export function tilePhoto(category: string, products: Product[]): string | undefined {
	const own = products.filter((p) => p.cat === category && p.image);
	return (own.find((p) => p.id === TILES[category]?.photo) ?? own[0])?.image;
}

/* Кирпич, ламинат, краска продаются листами, мешками и квадратными метрами:
   цена в комплекте — за одну единицу, об этом надо предупредить */
const UNIT = /м²|лист|мешок|рулон|\d\s(шт|кг|л|м)(?=[\s,.]|$)/i;
export const soldByUnit = (p: Product): boolean => p.cat === 'qurilish' && UNIT.test(p.title.ru);
