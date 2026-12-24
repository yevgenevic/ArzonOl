// Заглушка вместо битого фото и подгонка неквадратного фото. Перенос из app.js
// старой витрины. Функции трогают DOM и вызываются только в браузере.

/* Заглушка вместо битого фото: нейтральная рамка, видна и в светлой, и в тёмной теме */
export const IMG_FALLBACK =
	'data:image/svg+xml,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><g fill="none" stroke="#9aa0a6" stroke-width="3" ' +
			'stroke-linecap="round" stroke-linejoin="round" opacity=".7"><rect x="38" y="42" width="44" height="36" rx="4"/>' +
			'<circle cx="51" cy="54" r="4"/><path d="M40 74l13-13 9 9 6-6 12 12"/></g></svg>'
	);

/* Лёгкие копии фото каталога (scripts/photos.mjs): браузер берёт подходящую под экран.
   В src остаётся исходный снимок — запасной, если копии нет. У фото продавцов и у
   внешних адресов копий нет */
export const PHOTO_WIDTHS = [240, 560, 900];

export function photoSet(src: string | null | undefined): string | undefined {
	const path = src?.match(/^\/assets\/img\/products\/([\w-]+\/[\w-]+)\.jpg$/)?.[1];
	return path && PHOTO_WIDTHS.map((width) => `/photos/${path}-${width}.webp ${width}w`).join(', ');
}

/* Неквадратное фото в квадратной рамке показываем целиком, а каждую свободную
   полосу закрашиваем средним цветом того края снимка, к которому она примыкает */
export const PHOTO_SELECTOR = '.card__media img, .orbit__media img, .orbit--bare img, .sheet__photo > img';

const edgeFills = new Map<string, string>();

function edgeFill(img: HTMLImageElement): string {
	const cached = edgeFills.get(img.src);
	if (cached) return cached;
	const wide = img.naturalWidth > img.naturalHeight;
	const w = 48;
	const h = Math.max(1, Math.round((48 * img.naturalHeight) / img.naturalWidth));
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) return '';
	ctx.drawImage(img, 0, 0, w, h);
	const average = (d: Uint8ClampedArray) => {
		const sum = [0, 0, 0];
		for (let i = 0; i < d.length; i += 4) {
			sum[0] += d[i];
			sum[1] += d[i + 1];
			sum[2] += d[i + 2];
		}
		return `rgb(${sum.map((v) => Math.round(v / (d.length / 4))).join(' ')})`;
	};
	const [first, last] = wide
		? [ctx.getImageData(0, 0, w, 1).data, ctx.getImageData(0, h - 1, w, 1).data]
		: [ctx.getImageData(0, 0, 1, h).data, ctx.getImageData(w - 1, 0, 1, h).data];
	const fill = `linear-gradient(${wide ? 'to bottom' : 'to right'}, ${average(first)} 50%, ${average(last)} 50%)`;
	edgeFills.set(img.src, fill);
	return fill;
}

function fitPhoto(img: HTMLImageElement) {
	const { naturalWidth: w, naturalHeight: h } = img;
	const letterboxed = w > 0 && Math.abs(w - h) / Math.max(w, h) > 0.02;
	img.classList.toggle('is-letterboxed', letterboxed);
	let fill = '';
	if (letterboxed) {
		try {
			fill = edgeFill(img);
		} catch {
			fill = ''; // холст «испачкан» чужой картинкой: остаётся рамка без заливки
		}
	}
	if (img.parentElement) img.parentElement.style.background = fill;
}

function isPhoto(el: EventTarget | null): el is HTMLImageElement {
	return el instanceof HTMLImageElement && el.matches(PHOTO_SELECTOR);
}

/* Не открылась лёгкая копия — пробуем исходный снимок, не открылся и он — заглушка */
function recover(img: HTMLImageElement) {
	if (img.hasAttribute('srcset')) img.removeAttribute('srcset');
	else if (img.getAttribute('src') !== IMG_FALLBACK) img.src = IMG_FALLBACK;
}

function settle(img: HTMLImageElement) {
	if (img.naturalWidth === 0) recover(img);
	else if (isPhoto(img)) fitPhoto(img);
}

/* load не всплывает, поэтому ловим его (и error) на фазе перехвата. Снимки,
   загрузившиеся до гидратации, обрабатываем один раз при установке */
export function installPhotoHandlers(root: Document): () => void {
	const onLoad = (e: Event) => {
		if (isPhoto(e.target)) fitPhoto(e.target);
	};
	// Битое или пустое фото: вместо него браузер рисовал alt, и текст наезжал на ♡
	const onError = (e: Event) => {
		if (e.target instanceof HTMLImageElement) recover(e.target);
	};
	root.addEventListener('load', onLoad, true);
	root.addEventListener('error', onError, true);
	for (const img of root.querySelectorAll<HTMLImageElement>(`${PHOTO_SELECTOR}, img[srcset]`)) {
		if (img.complete) settle(img);
	}
	return () => {
		root.removeEventListener('load', onLoad, true);
		root.removeEventListener('error', onError, true);
	};
}
