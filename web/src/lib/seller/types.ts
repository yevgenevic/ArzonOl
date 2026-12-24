import type { Localized } from '../i18n/index.ts';

/* Ответ GET /api/seller и всех действий продавца (backend/seller_routes.py) */
export type SellerStatus = 'pending' | 'approved' | 'rejected' | 'paused';

export interface Contacts {
	phone: string;
	telegram: string;
	region: string;
	address: string;
}

export interface Seller extends Contacts {
	id: number;
	name: string;
	categories: string[];
	photo: string | null;
	status: SellerStatus;
	note: string;
}

export interface SellerItem {
	id: string;
	cat: string;
	brand: string;
	title: Localized;
	image: string;
	price: number;
	inStock: boolean;
	delivery: boolean;
	updated: string;
	/* Через сколько суток цена скроется с сайта; 0 — уже скрыта */
	daysLeft: number;
	/* Самая низкая цена в наличии у остальных магазинов */
	low: number | null;
	views: number;
	contacts: number;
}

export interface Suggestion {
	id: number;
	title: string;
	price: number;
	photo: string | null;
	status: 'pending' | 'approved' | 'rejected';
	note: string;
}

export interface Cabinet {
	seller: Seller | null;
	offers: SellerItem[];
	suggestions: Suggestion[];
	days: { date: string; count: number }[];
	dueDays: number;
}
