import type { Source, Table } from './read.ts';
import { unitOf, type Unit } from './units.ts';

/* Одна строка списка: что нужно и сколько, если количество стоит в своём столбце.
   Количество внутри текста («Диван 2 шт») разбирает подбор: оно зависит от товара */
export interface Wish {
	text: string;
	amount: { n: number; unit: Unit | null; raw: string } | null;
}

export const MAX_WISHES = 200;
const MAX_TEXT = 160;

/* Заголовки столбцов на трёх языках */
const NAME = /^(список( товаров| покупок)?|товары?|наименовани[ея].*|названи[ея].*|материалы?|позици[яи]|номенклатура|продукты?|описание|tovar(lar)?( nomi)?|mahsulot(lar)?( nomi)?|nomi|nomlanishi|material(lar|s)?|items?|name|products?( name)?|description|товар(лар)? номи|маҳсулот(лар)?( номи)?|номи)$/;
const AMOUNT = /^(кол[-. ]*во.*|количество.*|к-во.*|кол|сколько.*|объем.*|miqdor.*|soni|nechta.*|миқдор.*|сони|qty|quantity|amount|count)$/;
const UNIT = /^(ед.*|единиц.*|o'?lchov.*|birlik.*|unit.*|uom|ўлчов.*|бирлик.*)$/;
/* Слова из шапки, оставшиеся отдельной строкой: Word без таблицы кладёт каждую ячейку на свою */
const LABEL = /^(ед|ед\.? ?изм|единица измерения|кол-?во|количество|цена|сумма|стоимость|miqdori?|soni|o'lchov birligi|birligi|narxi?|summasi?|миқдори?|сони|нархи?|қиймати|unit|qty|quantity|amount|price|cost)$/;
/* «Список для ремонта», «Смета на кухню», «Xaridlar ro'yxati» — название списка, а не товар */
const TITLE = /(?<!\p{L})(список|списка|смета|перечень|заявка|ro'yxati?|smeta(si)?|рўйхати?|сметаси|shopping list|estimate)(?!\p{L})|^list( of| for|$)/u;
const TOTAL = /^(итого|всего|сумма|jami|umumiy|жами|total|subtotal)(?![\p{L}])/iu;

const plain = (cell: string) => cell.trim().toLowerCase().replace(/[‘’ʻʼ`]/g, "'").replaceAll('ё', 'е').replace(/\s+/g, ' ').replace(/[:*.]+$/, '');
const words = (cell: string) => (cell.match(/\p{L}{2,}/gu)?.join('').length ?? 0) >= 3 && !unitOf(cell);
const NUMBER = /^(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d+))?\s*(\D{0,12})$/;

function amountOf(cell: string): Wish['amount'] {
	const m = cell.replace(/[\u00a0\u202f]/g, ' ').trim().match(NUMBER);
	const unit = m?.[3] ? unitOf(m[3]) : null;
	if (!m || (m[3] && !unit)) return null;
	const n = Number(`${m[1].replaceAll(' ', '')}.${m[2] ?? 0}`);
	return n > 0 ? { n, unit, raw: cell.trim() } : null;
}

/* Доля строк, где в столбце стоит нужное */
const share = (table: Table, column: number, fits: (cell: string) => boolean): number => {
	const filled = table.map((row) => row[column]?.trim() ?? '').filter(Boolean);
	return filled.length < table.length / 2 ? 0 : filled.filter(fits).length / filled.length;
};
const isIndex = (table: Table, column: number): boolean => table.length > 1 && table.every((row, i) => row[column]?.trim().replace(/[.)]$/, '') === String(i + 1));

interface Columns {
	name: number;
	amount: number;
	unit: number;
	/* С какой строки начинаются товары */
	from: number;
}

function header(table: Table): Columns | null {
	for (const [i, row] of table.slice(0, 15).entries()) {
		const cells = row.map(plain);
		const [name, amount, unit] = [NAME, AMOUNT, UNIT].map((kind) => cells.findIndex((c) => kind.test(c)));
		// Одно слово «Материалы» посреди списка — подпись раздела, а не шапка таблицы
		if (name >= 0 && (amount >= 0 || unit >= 0 || cells.filter(Boolean).length > 1 || i === 0)) return { name, amount, unit, from: i + 1 };
	}
	return null;
}

function guess(table: Table): Columns {
	const columns = [...Array(table.reduce((most, row) => Math.max(most, row.length), 0)).keys()];
	const letters = (c: number) => table.reduce((sum, row) => sum + (words(row[c] ?? '') ? 20 + Math.min(40, row[c].length) : 0), 0);
	const name = columns.reduce((best, c) => (letters(c) > letters(best) ? c : best), 0);
	// 1, 2, 3 слева от названия — номера строк, а справа — уже количество
	const amounts = columns.filter((c) => c !== name && !(c < name && isIndex(table, c)) && share(table, c, (cell) => (amountOf(cell)?.n ?? Infinity) < 10000) > 0.6);
	return { name, amount: amounts.find((c) => c > name) ?? amounts[0] ?? -1, unit: columns.findIndex((c) => share(table, c, (cell) => !!unitOf(cell)) > 0.6), from: 0 };
}

/* ---------- Текст ---------- */

function split(text: string, by: string): Table {
	const rows: Table = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	const next = () => (row.push(cell.trim()), (cell = ''));
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (quoted) {
			if (c !== '"') cell += c;
			else if (text[i + 1] === '"') (cell += c), i++;
			else quoted = false;
		} else if (c === '"' && !cell.trim()) quoted = true;
		else if (c === by) next();
		else if (c === '\n') next(), rows.push(row), (row = []);
		else cell += c;
	}
	next();
	rows.push(row);
	return rows.filter((r) => r.some(Boolean));
}

/* Запятая бывает и внутри названия («Цемент М400, мешок 50 кг»): столбцы она делит,
   только если есть шапка или столбец с количеством */
export function tableFromText(source: string): Table {
	const text = source.replace(/\r\n?/g, '\n').replace(/^sep=.\n/i, '');
	for (const by of ['\t', ';', ',']) {
		if (!text.includes(by)) continue;
		const table = split(text, by);
		const wide = table.filter((r) => r.filter(Boolean).length > 1).length >= table.length * 0.6;
		if (!wide) continue;
		const head = header(table);
		if ((head && table[head.from - 1].length > 1) || (table.length > 1 && by !== ',') || guess(table).amount >= 0) return table;
	}
	const lines = text.split('\n').filter((l) => l.trim());
	// «Диван, матрас, 2 стула» одной строкой
	const parts = lines.length === 1 ? lines[0].split(/;|,\s/) : [];
	return (parts.length > 1 && parts.every(words) ? parts : lines).map((l) => [l]);
}

/* ---------- Список ---------- */

const bullet = /^\s*(?:\d{1,3}\s?[.)](?=\s|\p{L})|[-–—•·▪◦●○■□✓✔☐☑*+]+(?=\s|\p{L})|\[.?\])\s*/u;

function fromTable(rows: Table): Wish[] {
	const table = rows.filter((r) => r.some((c) => c?.trim())).map((r) => Array.from(r, (c) => c ?? ''));
	if (!table.length) return [];
	const columns = header(table) ?? guess(table);
	const body = table.slice(columns.from);
	// «1 Диван, 2 Кровать, 3 Шкаф»: это номера строк, а не количество
	const numbered = body.length > 2 && body.every((r, i) => new RegExp(`^\\s*${i + 1}\\s+\\p{L}`, 'u').test(r[columns.name] ?? ''));
	return body.flatMap((row): Wish[] => {
		const cell = row[columns.name] ?? '';
		// Строка короче других: берём первую ячейку с текстом
		const raw = words(cell) || columns.from ? cell : (row.find(words) ?? '');
		const text = (numbered ? raw.replace(/^\s*\d+/, '') : raw).replace(bullet, '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
		if (!words(text) || TOTAL.test(text) || /:$/.test(text) || TITLE.test(plain(text)) || NAME.test(plain(text)) || LABEL.test(plain(text))) return [];
		const amount = columns.amount >= 0 ? amountOf(row[columns.amount] ?? '') : null;
		const unit = columns.unit >= 0 ? unitOf(row[columns.unit] ?? '') : null;
		return [{ text, amount: amount && !amount.unit && unit ? { n: amount.n, unit, raw: `${amount.raw} ${row[columns.unit].trim()}` } : amount }];
	});
}

export const readWishes = (source: Source): Wish[] => ('text' in source ? [tableFromText(source.text)] : source.tables).flatMap(fromTable);
