import { describe, expect, it } from 'vitest';
import { rootTarget } from './root.ts';
import type { Product } from './types.ts';

const products = [{ id: 'f01', title: { ru: 'Угловой диван «Милан»', uz: 'Burchak divan «Milan»', en: 'Corner sofa Milan' } }] as unknown as Product[];
const at = (q: string) => new URL(`http://x/${q}`);

describe('rootTarget', () => {
	it('sends old product links to the product address', () => {
		expect(rootTarget(at('?product=f01'), 'ru', products)).toEqual({ location: '/ru/product/uglovoy-divan-milan-f01', status: 301 });
		expect(rootTarget(at('?product=f01&utm=x'), 'ru', products)).toEqual({ location: '/ru/product/uglovoy-divan-milan-f01?utm=x', status: 301 });
	});
	it('sends everything else to the language home with its parameters', () => {
		expect(rootTarget(at('?product=zz'), 'ru', products)).toEqual({ location: '/ru', status: 302 });
		expect(rootTarget(at('?utm=x'), 'uz', products)).toEqual({ location: '/uz?utm=x', status: 302 });
		expect(rootTarget(at('?product=f01'), 'ru', null)).toEqual({ location: '/ru', status: 302 });
	});
});
