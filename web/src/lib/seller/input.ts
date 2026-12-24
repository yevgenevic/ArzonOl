/* Проверка и подготовка того, что вводит продавец. Те же правила — в backend/schemas.py */

/* «90 123-45-67», «+998901234567» → «+998901234567»; не похоже на номер — null */
export function readPhone(value: string): string | null {
	const digits = value.replace(/\D/g, '');
	const full = digits.startsWith('998') && digits.length === 12 ? digits : `998${digits}`;
	return /^998[1-9]\d{8}$/.test(full) ? `+${full}` : null;
}

/* «@name», «https://t.me/name» → «name»; пусто — можно, непонятное — null */
export function readTelegram(value: string): string | null {
	const name = value.trim().replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/)?@?/i, '').replace(/\/$/, '');
	return !name || /^[A-Za-z]\w{4,31}$/.test(name) ? name : null;
}

export const readPrice = (value: string): number => Number(value.replace(/\D/g, '').slice(0, 10));
export const groupDigits = (value: number): string => (value ? String(value).replace(/\B(?=(\d{3})+$)/g, ' ') : '');

/* Цена с пробелами прямо при вводе. Курсор остаётся у той же цифры */
export function priceInput(input: HTMLInputElement): number {
	const before = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').length;
	const price = readPrice(input.value);
	input.value = groupDigits(price);
	let at = 0;
	for (let seen = 0; seen < before && at < input.value.length; at++) if (/\d/.test(input.value[at])) seen++;
	input.setSelectionRange(at, at);
	return price;
}

/* Сервер отверг цену: лишний или потерянный ноль. Между чем и чем он ждал */
export function priceRange(detail: string): { low: number; high: number } | null {
	const m = /^price-range:(\d+):(\d+)$/.exec(detail);
	return m && { low: Number(m[1]), high: Number(m[2]) };
}

const MAX_SIDE = 1200;
const MAX_LENGTH = 1_000_000;

/* Снимок с телефона весит мегабайты и хранит место съёмки. Перерисовываем его:
   остаётся JPEG до 1200 пикселей без лишних сведений */
export async function shrinkPhoto(file: File): Promise<string> {
	const image = await createImageBitmap(file);
	for (let side = MAX_SIDE, quality = 0.84; ; side *= 0.8, quality -= 0.06) {
		const scale = Math.min(1, side / Math.max(image.width, image.height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(image.width * scale));
		canvas.height = Math.max(1, Math.round(image.height * scale));
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#fff'; // прозрачный фон PNG в JPEG стал бы чёрным
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
		const data = canvas.toDataURL('image/jpeg', quality);
		if (data.length <= MAX_LENGTH || quality < 0.5) return data;
	}
}
