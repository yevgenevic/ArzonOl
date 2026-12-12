import { expect, test } from 'vitest';
import { bestOffer, inStockCount, lowestPrice, offersCount, priceRange, savings } from './prices.ts';

const offer = (price: number, inStock = true) => ({ platform: 'x', price, inStock, delivery: 1, url: '#' });

test('no stock means no price and no deal', () => {
	const p = { offers: [offer(100, false)] };
	expect(bestOffer(p)).toBeNull();
	expect(priceRange(p)).toEqual({ min: null, max: null });
	expect(savings(p)).toEqual({ amount: 0, percent: 0 });
	expect(bestOffer(null)).toBeNull();
});

test('range and savings use in-stock offers only', () => {
	const p = { offers: [offer(800), offer(1000), offer(100, false)] };
	expect(bestOffer(p)?.price).toBe(800);
	expect(priceRange(p)).toEqual({ min: 800, max: 1000 });
	expect(savings(p)).toEqual({ amount: 200, percent: 20 });
});

test('guest price comes from minPrice, member price from offers', () => {
	expect(lowestPrice({ offers: [], minPrice: 500 })).toBe(500);
	expect(lowestPrice({ offers: [], minPrice: null })).toBeNull();
	expect(lowestPrice({ offers: [offer(700)], minPrice: 500 })).toBe(700);
});

test('counts work without offers', () => {
	const guest = { offers: [], offersCount: 3, availability: [{ platform: 'a', inStock: true }, { platform: 'b', inStock: false }] };
	expect(inStockCount(guest)).toBe(1);
	expect(offersCount(guest)).toBe(3);
	expect(offersCount({ offers: [offer(1), offer(2)] })).toBe(2);
});
