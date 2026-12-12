import { describe, expect, it, vi } from 'vitest';
import { ApiError, api, apiErrorKey, safeURL } from './api.ts';

describe('api', () => {
	it('turns errors into translated keys', () => {
		const key = apiErrorKey;
		expect(key(401, 'Неверный email или пароль', '/api/auth/login')).toBe('error.credentials');
		expect(key(401, 'Требуется вход', '/api/tracked')).toBe('error.session');
		expect(key(422, [{ loc: ['body', 'email'], msg: 'value is not a valid email address' }], '/api/auth/register')).toBe('error.email');
		expect(key(422, [{ loc: ['body', 'password'], msg: 'String should have at least 6 characters' }])).toBe('error.password');
		expect(key(422, [{ loc: ['body', 'target_price'], msg: 'Input should be greater than 0' }])).toBe('error.validation');
		expect(key(409, 'Этот email уже зарегистрирован')).toBe('error.emailTaken');
		expect(key(400, 'Текущий пароль неверен', '/api/profile/password')).toBe('error.currentPassword');
		expect(key(403, 'x')).toBe('error.forbidden');
		expect(key(404, 'x')).toBe('error.notFound');
		expect(key(429, 'x')).toBe('error.rateLimit');
		expect(key(503, 'x')).toBe('error.server');
		expect(key(418, 'teapot')).toBe('error.generic');
	});

	it('keeps the raw detail and the status', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const fetchFn = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address' }] }), { status: 422 })
		);
		const err = (await api('/api/auth/login', { method: 'POST', body: {}, fetchFn }).catch((e) => e)) as ApiError;
		expect(err).toBeInstanceOf(ApiError);
		expect(err.key).toBe('error.email');
		expect(err.status).toBe(422);
		expect(err.detail).toMatch(/not a valid email/);
		const offline = (await api('/api/catalog', { fetchFn: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) }).catch((e) => e)) as ApiError;
		expect(offline.key).toBe('error.network');
		expect(offline.status).toBe(0);
	});

	it('urls cannot execute script', () => {
		expect(safeURL('javascript:alert(1)')).toBe('#');
		expect(safeURL('data:text/html,test')).toBe('#');
		expect(safeURL('https://example.com/item')).toBe('https://example.com/item');
	});
});
