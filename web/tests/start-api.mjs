// FastAPI для сквозных тестов: свежая база во временной папке, порт 8100.
// Запускается из playwright.config.ts и живёт, пока идут тесты.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const python = process.env.PYTHON ?? 'python3';
const cwd = fileURLToPath(new URL('../../backend/', import.meta.url));
const db = join(tmpdir(), 'arzonol-e2e.db');
for (const suffix of ['', '-shm', '-wal']) rmSync(db + suffix, { force: true });

// Почта: письма никуда не уходят, а складываются в файл по одному JSON на строку
const letters = join(tmpdir(), 'arzonol-e2e-mail.jsonl');
writeFileSync(letters, '');
const mail = createServer((socket) => {
	let seen = '';
	let to = '';
	let body = false;
	socket.on('error', () => {});
	socket.write('220 test\r\n');
	socket.on('data', (chunk) => {
		seen += chunk;
		for (;;) {
			const end = seen.indexOf(body ? '\r\n.\r\n' : '\r\n');
			if (end < 0) return;
			const part = seen.slice(0, end);
			seen = seen.slice(end + (body ? 5 : 2));
			if (body) appendFileSync(letters, JSON.stringify({ to, raw: part }) + '\n');
			else if (/^RCPT/i.test(part)) to = part.match(/<(.+?)>/)?.[1] ?? '';
			const data = !body && /^DATA/i.test(part);
			socket.write(data ? '354 go\r\n' : /^QUIT/i.test(part) && !body ? '221 bye\r\n' : '250 ok\r\n');
			body = data;
		}
	});
}).listen(0, '127.0.0.1');
await new Promise((ready) => mail.once('listening', ready));

const env = {
	...process.env,
	ARZONOL_LOAD_ENV: '0',
	ARZONOL_DB_PATH: db,
	OPENROUTER_API_KEY: '',
	ARZONOL_SMTP_HOST: '127.0.0.1',
	ARZONOL_SMTP_PORT: String(mail.address().port),
	ARZONOL_SMTP_USER: '',
	ARZONOL_SMTP_FROM: 'shop@example.com'
};
const seed = spawnSync(python, ['seed.py'], { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] });
if (seed.status !== 0) process.exit(seed.status ?? 1);

const api = spawn(python, ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8100'], {
	cwd,
	env,
	stdio: 'inherit'
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => api.kill(signal));
api.on('exit', (code) => process.exit(code ?? 0));
