/* Файл со списком → строки и ячейки. Всё читает браузер: на сервер файл не уходит.
   Вид файла узнаём по содержимому, а не по имени: его могли переименовать */
export type Problem = 'empty' | 'big' | 'many' | 'type' | 'old' | 'broken' | 'browser' | 'offline';

export class ListError extends Error {
	readonly problem: Problem;
	constructor(problem: Problem) {
		super(problem);
		this.problem = problem;
	}
}

export type Table = string[][];
/* В Excel листов бывает несколько; обычный текст на столбцы делит уже разбор списка */
export type Source = { tables: Table[] } | { text: string };

export const MAX_FILE = 5 * 1024 * 1024;
const MAX_UNPACKED = 40 * 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_COLUMNS = 50;

export async function readSource(file: Blob): Promise<Source> {
	if (file.size > MAX_FILE) throw new ListError('big');
	let bytes: Uint8Array<ArrayBuffer>;
	try {
		bytes = new Uint8Array(await file.arrayBuffer());
	} catch {
		throw new ListError('broken'); // папка вместо файла или файл уже удалили
	}
	if (!bytes.length) throw new ListError('empty');
	const starts = (...sign: number[]) => sign.every((b, i) => bytes[i] === b);
	// Старые .xls и .doc, а ещё любой файл Office под паролем
	if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new ListError('old');
	if (starts(0x50, 0x4b)) return readOffice(bytes);
	return { text: readText(bytes) };
}

/* ---------- Текст и CSV ---------- */

function readText(bytes: Uint8Array): string {
	const decode = (label: string, fatal = false) => new TextDecoder(label, { fatal }).decode(bytes);
	let text: string;
	if (bytes[0] === 0xff && bytes[1] === 0xfe) text = decode('utf-16le');
	else if (bytes[0] === 0xfe && bytes[1] === 0xff) text = decode('utf-16be');
	else
		try {
			text = decode('utf-8', true);
		} catch {
			text = decode('windows-1251'); // так CSV сохраняет русский Excel
		}
	if (/^\s*<(!doctype html|html|table)/i.test(text)) throw new ListError('old'); // «.xls» из 1С бывает страницей
	// Картинка, PDF, архив: в них есть символы, которых в тексте не бывает
	if (/^\s*(%PDF|\{\\rtf|<\?xml)/.test(text) || /[\u0000-\u0008\u000e-\u001a]/.test(text)) throw new ListError('type');
	return text;
}

/* ---------- Excel и Word: архив с XML внутри ---------- */

async function readOffice(bytes: Uint8Array<ArrayBuffer>): Promise<Source> {
	if (typeof DecompressionStream === 'undefined') throw new ListError('browser');
	let archive: Archive;
	try {
		archive = openZip(bytes);
	} catch {
		throw new ListError('broken');
	}
	const kind = archive.has('xl/workbook.xml') ? readWorkbook : archive.has('word/document.xml') ? readDocument : null;
	if (!kind) throw new ListError('type');
	try {
		return { tables: await kind(archive) };
	} catch (e) {
		throw e instanceof ListError ? e : new ListError('broken');
	}
}

interface Archive {
	has(name: string): boolean;
	/* Содержимое без приставок пространств имён: <w:t> и <t> — одно и то же */
	xml(name: string): Promise<string>;
}

function openZip(bytes: Uint8Array<ArrayBuffer>): Archive {
	const view = new DataView(bytes.buffer);
	let end = bytes.length - 22;
	while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
	if (end < 0) throw new Error('zip');
	const files = new Map<string, { method: number; size: number; at: number }>();
	let at = view.getUint32(end + 16, true);
	for (let left = view.getUint16(end + 10, true); left > 0; left--) {
		if (view.getUint32(at, true) !== 0x02014b50) throw new Error('zip');
		const [name, extra, comment] = [28, 30, 32].map((shift) => view.getUint16(at + shift, true));
		files.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)), {
			method: view.getUint16(at + 10, true),
			size: view.getUint32(at + 20, true),
			at: view.getUint32(at + 42, true)
		});
		at += 46 + name + extra + comment;
	}

	let unpacked = 0;
	return {
		has: (name) => files.has(name),
		async xml(name) {
			const file = files.get(name);
			if (!file) throw new Error(name);
			const from = file.at + 30 + view.getUint16(file.at + 26, true) + view.getUint16(file.at + 28, true);
			const packed = new Blob([bytes.subarray(from, from + file.size)]).stream();
			const reader = (file.method === 0 ? packed : packed.pipeThrough(new DecompressionStream('deflate-raw'))).getReader();
			const decoder = new TextDecoder();
			let text = '';
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				// Маленький архив может распаковаться в гигабайты
				unpacked += value.length;
				if (unpacked > MAX_UNPACKED) {
					void reader.cancel().catch(() => {});
					throw new ListError('big');
				}
				text += decoder.decode(value, { stream: true });
			}
			return (text + decoder.decode()).replace(/<(\/?)[\w.-]+:/g, '<$1');
		}
	};
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (s: string): string =>
	s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
		const code = hex ? parseInt(hex, 16) : Number(dec);
		return name ? (ENTITIES[name] ?? all) : code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
	});
const attr = (tag: string, name: string): string | undefined => tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)`))?.[1];
/* Весь текст внутри куска: у одной ячейки он бывает разбит на части разного вида */
const textIn = (xml: string): string =>
	unescape([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([^<]*))/g)].map((m) => m[1] ?? '').join('')).replace(/_x000D_/g, '');

async function readWorkbook(archive: Archive): Promise<Table[]> {
	const book = await archive.xml('xl/workbook.xml');
	const links = new Map([...(await archive.xml('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b([^>]*)>/g)].map(([, tag]) => [attr(tag, 'Id'), attr(tag, 'Target') ?? '']));
	const shared = archive.has('xl/sharedStrings.xml') ? [...(await archive.xml('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => textIn(m[1] ?? '')) : [];

	const tables: Table[] = [];
	for (const [, tag] of book.matchAll(/<sheet\b([^>]*)>/g)) {
		if (/hidden/i.test(attr(tag, 'state') ?? '')) continue;
		const target = links.get(attr(tag, '[\\w.-]+:id'));
		const path = target?.startsWith('/') ? target.slice(1) : `xl/${target}`;
		if (target && archive.has(path)) tables.push(readSheet(await archive.xml(path), shared));
	}
	if (!tables.length) throw new Error('sheets');
	return tables;
}

function readSheet(xml: string, shared: string[]): Table {
	const rows: Table = [];
	for (const [, row = ''] of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
		if (rows.length === MAX_ROWS) break;
		const cells: string[] = [];
		let next = 0;
		for (const [, tag, body = ''] of row.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
			// «AB12» → 27; без адреса ячейка идёт сразу за предыдущей
			const letters = attr(tag, 'r')?.match(/^[A-Z]+/)?.[0];
			const column = letters ? [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : next;
			next = column + 1;
			if (column >= MAX_COLUMNS) continue;
			const type = attr(tag, 't');
			const value = unescape(body.match(/<v\b[^>]*>([^<]*)/)?.[1] ?? '');
			if (type === 'e' || type === 'b') continue;
			const text = type === 's' ? shared[Number(value)] : type === 'inlineStr' ? textIn(body) : type === 'str' ? value : number(value);
			while (cells.length < column) cells.push('');
			cells[column] = text ?? '';
		}
		rows.push(cells);
	}
	return rows;
}

// Excel хранит 14,9 как 14.900000000000001
const number = (value: string): string => (value.trim() && Number.isFinite(Number(value)) ? String(Number(Number(value).toFixed(6))) : value);

/* Word: каждый абзац — строка, у таблицы строки и ячейки свои */
async function readDocument(archive: Archive): Promise<Table[]> {
	const rows: Table = [];
	let row: string[] | null = null;
	let text = '';
	const flush = () => {
		for (const line of text.split('\n')) if (line.trim()) rows.push(line.split('\t'));
		text = '';
	};
	for (const [, close, name, tail, inner] of (await archive.xml('word/document.xml')).matchAll(/<(\/?)(p|tr|tc|t|tab|br|cr)(?=[\s/>])[^>]*?(\/?)>([^<]*)/g)) {
		if (rows.length >= MAX_ROWS) break;
		if (name === 't') text += close || tail ? '' : unescape(inner);
		else if (name === 'tab') text += '\t';
		else if (name === 'br' || name === 'cr') text += '\n';
		else if (name === 'p' && close) {
			if (row) text += ' ';
			else flush();
		} else if (name === 'tr') {
			if (close && row) rows.push(row);
			row = close ? null : [];
			text = '';
		} else if (name === 'tc') {
			if (close) row?.push(text.replace(/\s+/g, ' ').trim());
			text = '';
		}
	}
	flush();
	return [rows];
}
