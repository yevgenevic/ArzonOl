import { readdirSync, readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { expect, test } from 'vitest';
import type { Category, Product } from '../types.ts';
import { createMatcher } from './match.ts';
import { MAX_FILE, readSource } from './read.ts';
import { readWishes, tableFromText, type Wish } from './rows.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));
const { products } = JSON.parse(read('../server/demo/products.json').toString()) as { products: Product[] };
const { categories } = JSON.parse(read('../server/demo/catalog.json').toString()) as { categories: Category[] };
const match = createMatcher(products, categories);
const LANGS = ['ru', 'uz', 'en'] as const;

const wishes = async (...parts: BlobPart[]) => readWishes(await readSource(new Blob(parts)));
const problem = (...parts: BlobPart[]) => readSource(new Blob(parts)).then(() => 'read', (e: { problem?: string }) => e.problem);
/* «Матрас ×2», «? Плита» — похожее, «—» — не нашли */
const short = (wish: Wish) => {
	const found = match(wish);
	const fit = found?.options[0];
	return !found ? 'section' : !fit ? '—' : `${found.status === 'similar' ? '? ' : ''}${fit.product.id} ×${fit.amount}`;
};
const pick = (text: string) => short({ text, amount: null });

/* Архив как у Excel и Word: сжатые файлы и оглавление в конце */
function zip(files: Record<string, string | Buffer>): Buffer<ArrayBuffer> {
	const body: Buffer[] = [];
	const index: Buffer[] = [];
	let at = 0;
	for (const [name, content] of Object.entries(files)) {
		const packed = deflateRawSync(content);
		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(8, 8);
		local.writeUInt16LE(name.length, 26);
		const entry = Buffer.alloc(46);
		entry.writeUInt32LE(0x02014b50, 0);
		entry.writeUInt16LE(8, 10);
		entry.writeUInt32LE(packed.length, 20);
		entry.writeUInt16LE(name.length, 28);
		entry.writeUInt32LE(at, 42);
		body.push(local, Buffer.from(name), packed);
		index.push(entry, Buffer.from(name));
		at += 30 + name.length + packed.length;
	}
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(index.length / 2, 10);
	end.writeUInt32LE(at, 16);
	return Buffer.concat([...body, ...index, end]);
}
const word = (body: string) => zip({ 'word/document.xml': `<w:document xmlns:w="w"><w:body>${body}</w:body></w:document>` });
const paragraph = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
const excel = (sheets: Record<string, string>, shared: string[] = []) =>
	zip({
		'xl/workbook.xml': `<workbook><sheets>${Object.keys(sheets).map((name, i) => `<sheet name="${name}" ${name.startsWith('-') ? 'state="hidden" ' : ''}r:id="r${i}"/>`).join('')}</sheets></workbook>`,
		'xl/_rels/workbook.xml.rels': `<Relationships>${Object.keys(sheets).map((_, i) => `<Relationship Id="r${i}" Target="worksheets/s${i}.xml"/>`).join('')}</Relationships>`,
		'xl/sharedStrings.xml': `<sst>${shared.map((s) => `<si>${s}</si>`).join('')}</sst>`,
		...Object.fromEntries(Object.values(sheets).map((rows, i) => [`xl/worksheets/s${i}.xml`, `<worksheet><sheetData>${rows}</sheetData></worksheet>`]))
	});

test('every catalog title finds its own product in three languages', () => {
	for (const lang of LANGS) for (const p of products) expect(pick(p.title[lang]), p.title[lang]).toBe(`${p.id} ×1`);
});

test('the sample files read and match completely, the same products in every language', async () => {
	const dir = new URL('../../../static/samples/', import.meta.url);
	const files = readdirSync(dir);
	expect(files).toHaveLength(3);
	const picks = await Promise.all(files.map(async (f) => (await wishes(readFileSync(new URL(f, dir)))).map(short)));
	expect(picks[0]).toEqual(['f01 ×1', 'f10 ×1', 't02 ×1', 'q04 ×20', 'q02 ×10', 'q10 ×6']);
	for (const list of picks) expect(list).toEqual(picks[0]);
});

test('says honestly when the catalog has nothing like it', () => {
	for (const text of ['Дверь межкомнатная', 'Молоко 1 л', 'Телефон', 'Eshik', 'Velosiped', 'Window', 'Bicycle']) expect(pick(text), text).toBe('—');
	// Похожее не выдаётся за найденное, и видно, что именно не совпало
	const other = match({ text: 'Краска зелёная', amount: null });
	expect(other?.status).toBe('similar');
	expect(other?.options[0].missing).toEqual(['зелёная']);
});

test('reads the amount beside the name and turns it into packs', () => {
	const cement = pick('Цемент').split(' ')[0];
	for (const text of ['Цемент М400 10 мешков', 'Цемент М400 - 10 шт', 'Цемент x10', '10 мешков цемента', 'Цемент 500 кг', 'Sement 10 qop', 'Cement 10 bags']) expect(pick(text), text).toBe(`${cement} ×10`);
	// Размер и марка — не количество
	for (const text of ['Матрас 160×200', 'Стиральная машина 7 кг', 'Цемент М400', 'Обои 1.06×10 м']) expect(pick(text), text).toMatch(/^[a-z]\d+ ×1$/);
	const brick = match({ text: 'Кирпич облицовочный', amount: { n: 2000, unit: 'piece', raw: '2 000 шт' } })?.options[0];
	expect(brick).toMatchObject({ amount: 20, need: '2 000 шт' });
});

test('finds the columns by the header or by the content', () => {
	const rows = (text: string) => readWishes({ text }).map((w) => [w.text, w.amount?.n ?? null, w.amount?.unit ?? null]);
	expect(rows('Смета на кухню;;;\n№;Наименование;Ед.;Кол-во\n1;Стулья;шт;8\n2;Краска, белая;л;10,5\n;Итого;;18')).toEqual([['Стулья', 8, 'piece'], ['Краска, белая', 10.5, 'l']]);
	expect(rows('Nomi,Miqdori\nDivan,1\nMatras,2')).toEqual([['Divan', 1, null], ['Matras', 2, null]]);
	// 1, 2, 3 слева — номера строк, справа — количество
	expect(rows('1\tДиван\n2\tМатрас')).toEqual([['Диван', null, null], ['Матрас', null, null]]);
	expect(rows('Диван\t1\nМатрас\t2')).toEqual([['Диван', 1, null], ['Матрас', 2, null]]);
	// Без столбцов: нумерация, маркеры, заголовок и запятая внутри названия
	expect(rows('Список для ремонта\n1. Диван\n2) Матрас\n- Цемент М400, мешок 50 кг\n\nСантехника:')).toEqual([['Диван', null, null], ['Матрас', null, null], ['Цемент М400, мешок 50 кг', null, null]]);
	expect(rows('Xaridlar ro‘yxati\nDivan')).toEqual([['Divan', null, null]]);
	expect(tableFromText('Диван, матрас, 2 стула')).toEqual([['Диван'], ['матрас'], ['2 стула']]);
});

test('skips section names instead of reporting them missing', () => {
	expect(['Мебель', 'Mebel', 'Furniture'].map(pick)).toEqual(['section', 'section', 'section']);
});

test('text comes in any encoding Excel and Notepad save', async () => {
	const text = 'Товар;Кол-во\r\nДиван;2';
	const cp1251 = Buffer.from([...text].map((c) => (c === 'ё' ? 0xb8 : c >= 'А' && c <= 'я' ? c.charCodeAt(0) - 0x410 + 0xc0 : c.charCodeAt(0))));
	for (const parts of [[text], ['\ufeff', text], [cp1251], [Buffer.from('\ufeff' + text, 'utf16le')], [Buffer.from('\ufeff' + text, 'utf16le').swap16()]] as BlobPart[][]) expect((await wishes(...parts)).map((w) => [w.text, w.amount?.n])).toEqual([['Диван', 2]]);
});

test('Excel: shared, inline and split strings, gaps, hidden and extra sheets', async () => {
	const file = excel(
		{
			A: '<row r="2"><c r="B2" t="s"><v>0</v></c><c r="D2" t="s"><v>1</v></c></row><row r="3"/><row r="4"><c r="B4" t="s"><v>2</v></c><c r="C4" t="e"><v>#REF!</v></c><c r="D4"><v>14.900000000000001</v></c></row>',
			'-old': '<row><c t="inlineStr"><is><t>Матрас</t></is></c></row>',
			B: '<row><c t="inlineStr"><is><t>Обои &amp; клей</t></is></c></row>'
		},
		['<t>Товар</t>', '<t>Количество</t>', '<r><t>Ла</t></r><r><rPr/><t xml:space="preserve">минат </t></r>']
	);
	expect((await wishes(file)).map((w) => [w.text, w.amount?.n ?? null])).toEqual([['Ламинат', 14.9], ['Обои & клей', null]]);
});

test('Word: paragraphs and tables', async () => {
	expect((await wishes(word(paragraph('Список покупок') + paragraph('Диван 2 шт') + paragraph('Матрас</w:t></w:r><w:r><w:t xml:space="preserve"> 160×200')))).map((w) => w.text)).toEqual(['Диван 2 шт', 'Матрас 160×200']);
	const table = [['№', 'Товар', 'Ед.', 'Кол-во'], ['1', 'Цемент', 'кг', '500'], ['2', 'Обои', 'рул', '5']].map((row) => `<w:tr>${row.map((cell) => `<w:tc>${paragraph(cell)}</w:tc>`).join('')}</w:tr>`).join('');
	expect((await wishes(word(`${paragraph('Смета')}<w:tbl>${table}</w:tbl>`))).map((w) => [w.text, w.amount?.n, w.amount?.unit])).toEqual([['Цемент', 500, 'kg'], ['Обои', 5, 'pack']]);
});

test('names the exact problem of a file it cannot read', async () => {
	const good = word(paragraph('Диван'));
	expect(await problem()).toBe('empty');
	expect(await problem(new Uint8Array(MAX_FILE + 1))).toBe('big');
	expect(await problem(excel({ A: `<row>${' '.repeat(45_000_000)}</row>` }))).toBe('big'); // маленький архив, огромное содержимое
	expect(await problem(good.subarray(0, good.length / 2))).toBe('broken');
	expect(await problem(zip({ 'word/document.xml': 'x' }).fill(0x55, 30, 50))).toBe('broken'); // испорчено само содержимое
	expect(await problem(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]))).toBe('old');
	expect(await problem('<html><table><tr><td>Диван</td></tr></table></html>')).toBe('old');
	expect(await problem(zip({ 'photo.txt': 'x' }))).toBe('type');
	expect(await problem('%PDF-1.7\n...')).toBe('type');
	expect(await problem(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]))).toBe('type');
	expect(await wishes('\n \n;;\n')).toEqual([]);
});

test('a long or hostile list does not hang the page', () => {
	const started = performance.now();
	const list = readWishes({ text: Array.from({ length: 5000 }, (_, i) => `${'<b>диван</b> '.repeat(40)}${i}`).join('\n') });
	expect(list).toHaveLength(5000);
	expect(list.every((w) => w.text.length <= 160)).toBe(true);
	for (const wish of list.slice(0, 200)) match(wish);
	expect(performance.now() - started).toBeLessThan(3000);
});
