/* Числа и единицы в строке списка: «2 шт», «50 кг», «160×200», «40 м2».
   Одинаково разбираются и строка из файла, и название товара */
export type Unit = 'piece' | 'pack' | 'kg' | 'l' | 'm' | 'm2' | 'spec';

const UNITS: [Unit, string][] = [
	['piece', 'шт|штук[аи]?|дона|та|sht|dona|ta|pcs|pc|pieces?|units?'],
	['pack', 'компл|комплект(?:а|ов)?|уп|упак|упаков(?:ка|ки|ок)|пач(?:ка|ки|ек)|меш(?:ок|ка|ков)|рул|рулон(?:а|ов)?|лист(?:а|ов)?|вед(?:ро|ра|ер|ёр)|вёдра|бан(?:ка|ки|ок)|короб(?:ка|ки|ок)|пар[аы]?|қоп|пакет(?:а|ов)?|qop|rulon|list|quti|paket|chelak|to\'?plam|komplekt|juft|bags?|rolls?|sheets?|packs?|sets?|box(?:es)?|buckets?|cans?|pairs?'],
	['kg', 'кг|килограмм(?:а|ов)?|kg|kilo|kilogramm?'],
	['m2', 'м2|м²|кв\\.?\\s?м|кв|квадрат(?:а|ов|ных)?(?:\\sметр(?:а|ов)?)?|m2|m²|kv\\.?\\s?m|kvadrat(?:\\smetr)?|sq\\.?\\s?m'],
	['l', 'л|литр(?:а|ов)?|l|litr|lit(?:er|re)s?'],
	['m', '(?:пог|п)\\.?\\s?м|м|метр(?:а|ов)?|m|metr|met(?:er|re)s?'],
	['spec', 'мм|см|вт|квт|гр?|дюйм(?:а|ов)?|класс(?:а)?|бту|mm|cm|sm|vt|w|kw|g|btu|dyuym|inch(?:es)?|sinf|class|"|\'\'|″|”']
];
const UNIT = UNITS.map(([, words]) => words).join('|');
const TONS = '(?:тонн[аы]?|т|tonna|tons?)';
const N = '\\d+(?:\\.\\d+)?';
const END = '(?![\\p{L}\\d])';

export const unitOf = (word: string): Unit | null => UNITS.find(([, words]) => new RegExp(`^(?:${words})\\.?$`, 'iu').test(word.trim()))?.[0] ?? null;

export interface Num {
	n: number;
	unit: Unit | null;
	/* Как написано в файле */
	raw: string;
	/* Число без единицы стоит с краю («Диван 2», «2 дивана»): похоже на количество */
	edge: boolean;
}

export interface Parsed {
	nums: Num[];
	/* «160×200»: меньшее число первым, порядок ничего не значит */
	pairs: { key: string; raw: string }[];
	/* Что осталось без чисел с единицами; запятые целы: они делят название на части */
	rest: string;
}

const price = new RegExp(`(?:до|за|по|цена|narxi|price)?\\s*${N}(?:[ .]\\d{3})*\\s*(?:млн|тыс|mln|ming)?\\.?\\s*(?:сум|сўм|so'm|sum|soum|uzs|руб|usd|\\$|у\\.?е)(?:ов|а|lik)?${END}\\.?(?:\\s*(?:gacha|гача))?`, 'giu');

export function parse(source: string): Parsed {
	let text = ` ${source} `
		.toLowerCase()
		.replace(/[\u00a0\u202f\u2009]/g, ' ')
		.replace(/[‘’ʻʼ`´]/g, "'")
		.replace(/(\d),(?=\d)/g, '$1.')
		.replace(price, ' ')
		// «2 000 шт» и «10 000»: пробел внутри числа. «160 200» — это размер
		.replace(/(?<![\d.])(\d{1,2}(?: \d{3})+|\d{3} 000)(?![\d.])/g, (all) => all.replaceAll(' ', ''))
		.replace(/(\d)\s*[xх×*]\s*(?=\d)/g, '$1×')
		// «М-400», «2-х спальная», «3-дверный»
		.replace(/(?<=[^\p{L}]\p{L})-(?=\d{3})/gu, '')
		.replace(/(?<!\d)2\s?-?\s?х?\s?-?\s?(?=спальн)/g, 'дву')
		.replace(/(?<!\d)3\s?-?\s?х?\s?-?\s?(?=дверн|створч)/g, 'трех');
	const nums: Num[] = [];
	const pairs: Parsed['pairs'] = [];
	const take = (pattern: string, use: (m: RegExpExecArray) => void) => {
		text = text.replace(new RegExp(pattern, 'gu'), (...args) => {
			use(args as unknown as RegExpExecArray);
			return ' ';
		});
	};

	take(`(?<![\\p{L}\\d.])(${N}(?:×${N})+)(?:\\s*(?:${UNIT})${END}\\.?)?`, (m) => pairs.push({ key: m[1].split('×').map(Number).sort((a, b) => a - b).join('×'), raw: m[1] }));
	// «x2», «2 x диван», «(2)», «- 2», «: 2» — всегда количество
	take(`(?<![\\p{L}\\d])[xх×*]\\s?(\\d{1,4})(?=\\s*(?:(?:шт|dona|pcs)\\p{L}*\\.?)?\\s*$)|(?<=^\\s*)(\\d{1,4})\\s?[xх×*](?=\\s)|\\((\\d{1,4})\\)(?=\\s*$)|(?:\\s[-–—]|[:=])\\s*(\\d{1,4})(?=\\s*$)`, (m) => {
		const n = [m[1], m[2], m[3], m[4]].find(Boolean)!;
		nums.push({ n: Number(n), unit: 'piece', raw: n, edge: false });
	});
	take(`(?<![\\p{L}\\d.])(${N})\\s?-?\\s?${TONS}${END}\\.?`, (m) => nums.push({ n: Number(m[1]) * 1000, unit: 'kg', raw: m[0].trim(), edge: false }));
	take(`(?<![\\p{L}\\d.])(${N})\\s?-?\\s?(${UNIT})${END}\\.?`, (m) => nums.push({ n: Number(m[1]), unit: unitOf(m[2]), raw: m[0].trim().replace(/\.$/, ''), edge: false }));
	const lone = text.trim();
	take(`(?<![\\p{L}\\d.])(${N})(?![\\p{L}\\d]|-\\p{L})`, (m) => {
		const first = lone.startsWith(m[1]) && /^[\d.]+\s+\p{L}/u.test(lone);
		nums.push({ n: Number(m[1]), unit: null, raw: m[1], edge: Number.isInteger(Number(m[1])) && (first || lone.endsWith(` ${m[1]}`)) });
	});
	return { nums, pairs, rest: text.replace(/\s+/g, ' ').trim() };
}
