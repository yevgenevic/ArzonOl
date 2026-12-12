// FastAPI для сквозных тестов: свежая база во временной папке, порт 8100.
// Запускается из playwright.config.ts и живёт, пока идут тесты.
import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const python = process.env.PYTHON ?? 'python3';
const cwd = fileURLToPath(new URL('../../backend/', import.meta.url));
const db = join(tmpdir(), 'arzonol-e2e.db');
for (const suffix of ['', '-shm', '-wal']) rmSync(db + suffix, { force: true });

const env = { ...process.env, ARZONOL_LOAD_ENV: '0', ARZONOL_DB_PATH: db, OPENROUTER_API_KEY: '' };
const seed = spawnSync(python, ['seed.py'], { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] });
if (seed.status !== 0) process.exit(seed.status ?? 1);

const api = spawn(python, ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8100'], {
	cwd,
	env,
	stdio: 'inherit'
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => api.kill(signal));
api.on('exit', (code) => process.exit(code ?? 0));
