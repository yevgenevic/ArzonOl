import type { Lang } from '../i18n/index.ts';

/* Подписи графика истории цен — перенос chartDate из frontend/assets/js/app.js.
   История помесячная («2025-09») или по дням («2025-09-26»). UTC — иначе пояс
   устройства сдвигал бы первое число в прошлый месяц */
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

export function chartDate(raw: unknown, lang: Lang, full = false): string {
	const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(raw ?? ''));
	if (!m) return String(raw ?? '');
	// Узбекские месяцы — свои: в браузерах с урезанными данными ICU Intl отдаёт «M09 26»
	if (lang === 'uz') {
		const month = (full ? UZ_MONTHS : UZ_MONTHS_SHORT)[+m[2] - 1];
		const head = m[3] ? `${+m[3]}-${month}` : month;
		return full ? `${head}, ${m[1]}` : head;
	}
	const date = new Date(Date.UTC(+m[1], +m[2] - 1, m[3] ? +m[3] : 1));
	const month = full ? 'long' : 'short';
	const parts: Intl.DateTimeFormatOptions = m[3] ? { day: 'numeric', month } : { month };
	if (full) parts.year = 'numeric';
	return new Intl.DateTimeFormat(lang, { ...parts, timeZone: 'UTC' }).format(date);
}

export interface ChartLabel {
	text: string;
	x: number;
	y: number;
	anchor: 'start' | 'middle' | 'end';
	now?: boolean;
}

export interface ChartModel {
	W: number;
	H: number;
	flat: boolean;
	levels: string;
	line: string;
	area: string;
	labels: ChartLabel[];
	points: { x: number; y: number; title: string; now: boolean }[];
	aria: string;
}

/* Геометрия графика в настоящих пикселях ширины блока. textW меряет подпись
   (в браузере — canvas), money и dates форматируют */
export function chartModel(
	history: { date: string; price: number }[],
	a: { width: number; textW: (text: string, weight?: number) => number; money: (n: number) => string; date: (raw: string, full?: boolean) => string; t: (key: string) => string }
): ChartModel {
	const W = a.width || 320;
	const H = 124;
	const PAD_X = 6;
	const TOP = 24; // над уровнем максимума — его подпись
	const BOTTOM = H - 42; // под уровнем минимума — его подпись, ниже ряд дат
	const GAP = 8;
	const n = history.length;
	const prices = history.map((h) => h.price);
	const minP = Math.min(...prices);
	const maxP = Math.max(...prices);
	const flat = minP === maxP;
	const pts = history.map((h, i) => ({
		x: PAD_X + (i / (n - 1)) * (W - PAD_X * 2),
		y: flat ? (TOP + BOTTOM) / 2 : BOTTOM - ((h.price - minP) / (maxP - minP)) * (BOTTOM - TOP),
		price: h.price,
		date: h.date
	}));
	const last = pts[n - 1];
	const f = (v: number) => v.toFixed(1);
	const labels: ChartLabel[] = [];

	// Текущая цена: над последней точкой, если линия пришла снизу, и под ней, если сверху
	const nowText = a.money(last.price);
	const nowY = pts[n - 2].price > last.price ? last.y + 17 : last.y - 9;
	const nowBox = { left: last.x - a.textW(nowText, 600), top: nowY - 12, bottom: nowY };

	// Максимум и минимум — у пунктира своего уровня слева; рядом с текущей ценой не помещается — уступает
	if (!flat) {
		for (const l of [
			{ key: 'chart.max', price: maxP, y: TOP - 9 },
			{ key: 'chart.min', price: minP, y: BOTTOM + 17 }
		]) {
			if (l.price === last.price) continue;
			const text = `${a.t(l.key)} ${a.money(l.price)}`;
			const right = PAD_X + a.textW(text);
			const overlaps = right + GAP > nowBox.left && l.y > nowBox.top - 3 && l.y - 12 < nowBox.bottom + 3;
			if (!overlaps) labels.push({ text, x: PAD_X, y: l.y, anchor: 'start' });
		}
	}
	labels.push({ text: nowText, x: last.x, y: nowY, anchor: 'end', now: true });

	// Даты — каждая k-я с наименьшим k, при котором подписи не налезают; первая и последняя — всегда
	const dates = pts.map((pt, i) => {
		const text = a.date(pt.date);
		const w = a.textW(text);
		const anchor: ChartLabel['anchor'] = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
		const left = anchor === 'start' ? pt.x : anchor === 'end' ? pt.x - w : pt.x - w / 2;
		return { i, text, x: pt.x, anchor, left, right: left + w };
	});
	const apart = (x: (typeof dates)[number], y: (typeof dates)[number]) => y.left >= x.right + GAP;
	const pickDates = (k: number) => {
		const picks = dates.filter((d) => d.i % k === 0 && d.i !== n - 1);
		while (picks.length > 1 && !apart(picks[picks.length - 1], dates[n - 1])) picks.pop();
		return [...picks, dates[n - 1]];
	};
	let shown = [dates[0]];
	for (let k = 1; k < n; k++) {
		const picks = pickDates(k);
		if (picks.every((d, j) => !j || apart(picks[j - 1], d))) {
			shown = picks;
			break;
		}
	}
	for (const d of shown) labels.push({ text: d.text, x: d.x, y: H - 4, anchor: d.anchor });

	const series = pts.map((pt) => `${a.date(pt.date, true)}: ${a.money(pt.price)}`);
	const line = pts.map((pt, i) => `${i ? 'L' : 'M'}${f(pt.x)},${f(pt.y)}`).join(' ');
	return {
		W,
		H,
		flat,
		levels: `M${PAD_X},${TOP} H${W - PAD_X} M${PAD_X},${BOTTOM} H${W - PAD_X}`,
		line,
		area: `${line} L${f(last.x)},${BOTTOM} L${f(pts[0].x)},${BOTTOM} Z`,
		labels: labels.map((l) => ({ ...l, x: +f(l.x), y: +f(l.y) })),
		points: pts.map((pt, i) => ({ x: +f(pt.x), y: +f(pt.y), title: series[i], now: i === n - 1 })),
		aria: `${a.t('chart.title')}. ${series.join('; ')}`
	};
}
