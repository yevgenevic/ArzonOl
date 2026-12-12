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
}

export interface Region {
	id: string;
	name: Localized;
	offset: number;
}

export interface CatalogRefs {
	demo: boolean;
	categories: Category[];
	platforms: Platform[];
	regions: Region[];
}
