import { describe, expect, it, test } from 'vitest';
import { bestOffer, inStockCount, lowestPrice, offersCount, priceRange, savings, deliveryDays, priceHistory, priceTrend, totalBundleSavings, trackStatus } from './prices.ts';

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

describe('member price helpers', () => {
	const off = (price: number, inStock = true) => ({ platform: 'p', price, inStock, delivery: 1, url: '#' });
	it('missing history does not invent a deal', () => {
		expect(priceHistory({}).length).toBe(0);
		expect(priceTrend({}).isAllTimeLow).toBe(false);
		expect(priceTrend({ history: [{ date: '2026-01', price: 200 }, { date: '2026-02', price: 150 }] })).toEqual({ diff: 50, percent: 25, isDrop: true, isAllTimeLow: true });
	});
	it('out of stock is not a reached target', () => {
		const status = trackStatus({ offers: [off(0, false)] }, 500);
		expect(status.current).toBeNull();
		expect(status.reached).toBe(false);
		expect(trackStatus({ offers: [off(400)] }, 500).reached).toBe(true);
	});
	it('bundle totals skip products without stock', () => {
		expect(totalBundleSavings([{ offers: [off(0, false)] }, { offers: [off(500), off(700)] }])).toEqual({ bestTotal: 500, worstTotal: 700, savedAmount: 200, savedPercent: 29 });
	});
	it('delivery adds the region offset', () => {
		expect(deliveryDays({ delivery: 2 }, 3)).toBe(5);
		expect(deliveryDays(null, 0)).toBe(1);
	});
});
