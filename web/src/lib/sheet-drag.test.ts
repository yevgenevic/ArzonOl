import { describe, expect, it } from 'vitest';
import { rubberband, settleMs, shouldClose } from './sheet-drag.ts';

describe('sheet drag', () => {
	it('rubberband resists and grows', () => {
		expect(rubberband(0, 500)).toBe(0);
		const a = rubberband(100, 500);
		expect(a).toBeGreaterThan(0);
		expect(a).toBeLessThan(100);
		expect(rubberband(200, 500)).toBeGreaterThan(a);
	});
	it('decides when to close', () => {
		const base = { open: true, released: true, size: 600 };
		expect(shouldClose({ ...base, velocity: 0.5, offset: 10 })).toBe(true);
		expect(shouldClose({ ...base, velocity: 0.1, offset: 180 })).toBe(true);
		expect(shouldClose({ ...base, velocity: 0.1, offset: 60 })).toBe(false);
		expect(shouldClose({ ...base, velocity: -0.2, offset: 200 })).toBe(false);
		expect(shouldClose({ ...base, released: false, velocity: 0.5, offset: 300 })).toBe(false);
		expect(shouldClose({ ...base, open: false, velocity: 0, offset: 0 })).toBe(true);
	});
	it('keeps settle time within bounds', () => {
		const a = { size: 600, exitMs: 320, enterMs: 420 };
		expect(settleMs({ ...a, close: true, offset: 100, velocity: 100 })).toBe(120);
		expect(settleMs({ ...a, close: true, offset: 100, velocity: 0 })).toBe(320);
		expect(settleMs({ ...a, close: false, offset: 50, velocity: 0 })).toBe(420);
		expect(settleMs({ ...a, close: false, offset: 50, velocity: -100 })).toBe(160);
	});
});
