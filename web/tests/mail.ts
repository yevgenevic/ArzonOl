import { expect, type APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/* Письма стенда ловит start-api.mjs: ни одно никуда не уходит */
export function codeFor(email: string): string {
	const lines = readFileSync(join(tmpdir(), 'arzonol-e2e-mail.jsonl'), 'utf8').trim().split('\n').filter(Boolean);
	const last = lines.map((line) => JSON.parse(line) as { to: string; raw: string }).findLast((letter) => letter.to === email);
	// Обычный текст письма; оформленный вид лежит рядом
	const plain = last?.raw.split('Content-Type: text/plain')[1]?.split('\r\n\r\n')[1] ?? '';
	const body = Buffer.from(plain, 'base64').toString();
	return body.match(/\d{6}/)?.[0] ?? '';
}

/* Каждый человек — со своего адреса: с одного сервер пускает 20 раз за десять минут,
   а тестов с регистрацией больше */
export const address = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}`;

/* Регистрация без окна: cookie сессии остаётся в request. Возвращает почту */
export async function signUp(request: APIRequestContext, tag: string, { headers = {}, ...data }: { headers?: Record<string, string>; name?: string; password?: string } = {}): Promise<string> {
	const email = `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
	const post = (code?: string) =>
		request.post('/api/auth/register', {
			headers: { 'x-forwarded-for': address(), ...headers },
			data: { email, password: 'test12345', name: 'Тест', lang: 'ru', region: 'tashkent', ...data, code }
		});
	expect(await (await post()).json()).toEqual({ confirm: true });
	expect((await post(codeFor(email))).status()).toBe(200);
	return email;
}
