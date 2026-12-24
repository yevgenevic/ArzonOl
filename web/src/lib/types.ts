import type { Localized } from './i18n/index.ts';

/* Справочники каталога — ответ GET /api/catalog (backend/catalog_routes.py) */
export interface Category {
	id: string;
	icon: string;
	glyph: string;
	label: Localized;
	hint: Localized;
}

export interface Platform {
	id: string;
	name: string;
	color: string;
	site_url: string;
	/* Частный продавец, а не магазин: в фильтр по магазинам не попадает */
	kind?: 'seller';
}

export interface Region {
	id: string;
	name: Localized;
	offset: number;
}

export interface CatalogRefs {
	demo: boolean;
	/* Демо без сервера (Vercel): почты и пароля нет, данные лежат в браузере */
	standalone?: boolean;
	/* На сервере настроена почта: можно предложить «Забыли пароль?» и письма о ценах */
	passwordReset?: boolean;
	categories: Category[];
	platforms: Platform[];
	regions: Region[];
}

/* Отчёт о спросе — ответ GET /api/stats/full (backend/admin_routes.py). Описано то,
   что читает TypeScript; остальное разбирает admin-demand.js */
export interface DemandReport {
	days: number;
	daily: { date: string; views: number; searches: number; tracked: number; clicks: number }[];
	totals: { views: number; searches: number; tracked: number; clicks: number };
	[more: string]: unknown;
}

/* Товар — элемент ответа GET /api/products. Гостю offers и history приходят
   пустыми, из цен есть только minPrice; availability у гостя — по названию магазина */
export interface Availability {
	platform: string;
	inStock: boolean;
}

export interface Offer {
	platform: string;
	price: number;
	inStock: boolean;
	/* Дней до доставки. У продавца: 1 — привезёт, 0 — забрать у него */
	delivery: number;
	url: string;
	seller?: SellerInfo;
}

/* Как связаться с продавцом и когда он подтвердил цену. Только вошедшим */
export interface SellerInfo {
	name: string;
	phone: string;
	telegram: string;
	region: string;
	address: string;
	updated: string;
}

export interface PricePoint {
	date: string;
	price: number;
}

export interface Product {
	id: string;
	cat: string;
	brand: string;
	title: Localized;
	rating: number;
	reviews: number;
	sold: number;
	image: string;
	thumbs: string[];
	minPrice: number | null;
	offersCount: number;
	availability: Availability[];
	offers: Offer[];
	history: PricePoint[];
}

/* Описание и характеристики для страницы товара: без цен, открыты гостю */
export interface ProductSpec {
	label: Localized;
	value: Localized;
}
export interface ProductDetails {
	description: Localized;
	specs: ProductSpec[];
}

/* Блоки главной — ответ GET /api/showcase. Сумм в нём нет: over — на сколько
   процентов магазин дороже самого дешёвого */
export interface Showcase {
	featured: { id: string; offers: { platform: string; over: number }[] } | null;
	more: { id: string; over: number }[];
	kits: { key: string; budget: number; ids: string[] }[];
}
