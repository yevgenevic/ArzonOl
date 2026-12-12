/* Шторка товара на телефоне: смахивание вниз — перенос initSheetDrag из
   frontend/assets/js/app.js. Ручка — грэббер (#sheet-grabber) над содержимым.
   Шторка идёт за пальцем 1:1, её можно поймать на лету. Решает скорость на
   отпускании: бросок закрывает, медленно на четверть высоты — тоже, иначе
   шторка возвращается. Вверх — резиновое сопротивление */

export const SHEET_FLICK = 0.4; // px/мс: быстрее — бросок, закрываем
export const SHEET_CLOSE_SHARE = 0.25; // доля высоты, после которой закрывает и медленное движение
export const DRAWER_SLOPE = 0.72 / 0.32; // начальный наклон --ease-drawer

// Чем дальше за границу, тем меньше шторка следует за пальцем
export const rubberband = (over: number, size: number, k = 0.55) => (over * size * k) / (size + k * Math.abs(over));

const clampMs = (ms: number, min: number, max: number) => Math.round(Math.min(Math.max(ms, min), max));

/* Направление на отпускании важнее пути: потянули вниз и повели вверх — передумали */
export function shouldClose(a: { open: boolean; released: boolean; velocity: number; offset: number; size: number }): boolean {
	return !a.open || (a.released && a.velocity > -0.05 && (a.velocity > SHEET_FLICK || a.offset > a.size * SHEET_CLOSE_SHARE));
}

/* Скорость пальца переходит в шторку: кривая стартует с той же скоростью */
export function settleMs(a: { close: boolean; offset: number; size: number; velocity: number; exitMs: number; enterMs: number }): number {
	const distance = a.close ? a.size - a.offset : Math.abs(a.offset);
	const speed = a.close ? a.velocity : a.velocity * -Math.sign(a.offset);
	const ms = speed > 0 ? (DRAWER_SLOPE * distance) / speed : Infinity;
	return a.close ? clampMs(ms, 120, a.exitMs) : clampMs(ms, 160, a.enterMs);
}

/* Жест оставляет на шторке свои transform и transition — до следующего
   открытия или до конца возврата. Дальше снова решает CSS */
export function clearSheetDrag(sheet: HTMLElement, backdrop: HTMLElement): void {
	for (const el of [sheet, backdrop]) {
		el.style.transition = '';
		el.style.transform = '';
		el.style.opacity = '';
	}
}

const cssMs = (name: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

/* Слушатели вешаются на шторку и ловят события грэббера: сам грэббер
   перерисовывается вместе с товаром. Возвращает функцию снятия */
export function installSheetDrag(opts: { overlay: HTMLElement; sheet: HTMLElement; backdrop: HTMLElement; onClose: () => void }): () => void {
	const { overlay, sheet, backdrop } = opts;
	let drag: { id: number; grab: number; size: number; offset: number; trail: [number, number][] } | null = null;
	const isOpen = () => overlay.classList.contains('is-open');
	const onHandle = (e: Event) => e.target instanceof Element && e.target.closest('#sheet-grabber');

	function down(e: PointerEvent) {
		// Второй палец во время жеста не перехватывает шторку
		if (!onHandle(e) || drag || !e.isPrimary || e.button !== 0 || !isOpen()) return;
		e.preventDefault();
		(e.target as Element).setPointerCapture(e.pointerId);
		// Шторку могли поймать на лету: продолжаем с того места, где она на экране
		const from = new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
		const shade = getComputedStyle(backdrop).opacity;
		sheet.style.transition = 'none';
		backdrop.style.transition = 'none';
		sheet.style.transform = `translateY(${from}px)`;
		backdrop.style.opacity = shade;
		drag = { id: e.pointerId, grab: e.clientY - from, size: sheet.offsetHeight, offset: from, trail: [[e.timeStamp, from]] };
	}

	function move(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		const raw = e.clientY - drag.grab;
		const offset = raw >= 0 ? raw : -rubberband(-raw, drag.size);
		drag.offset = offset;
		// Скорость — по хвосту движения (~50 мс)
		drag.trail.push([e.timeStamp, offset]);
		while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 50) drag.trail.shift();
		sheet.style.transform = `translateY(${offset}px)`;
		backdrop.style.opacity = String(1 - Math.min(Math.max(offset, 0) / drag.size, 1));
	}

	function release(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		const { offset, size, trail } = drag;
		drag = null;
		const [t0, y0] = trail[0];
		const lastMove = trail[trail.length - 1][0];
		// Палец остановился и только потом поднялся — броска не было
		const velocity = e.timeStamp - lastMove > 80 || e.timeStamp <= t0 ? 0 : (offset - y0) / (e.timeStamp - t0);
		const open = isOpen();
		const close = shouldClose({ open, released: e.type === 'pointerup', velocity, offset, size });

		if (matchMedia('(prefers-reduced-motion: reduce)').matches || (!close && Math.abs(offset) < 0.5)) {
			// Без движения: закрытие гасит шторку там, где отпустили; возврат — мгновенный
			if (close) {
				sheet.style.transition = '';
				backdrop.style.transition = '';
				backdrop.style.opacity = '';
			} else {
				clearSheetDrag(sheet, backdrop);
			}
		} else {
			const ms = settleMs({ close, offset, size, velocity, exitMs: cssMs('--dur-drawer-exit'), enterMs: cssMs('--dur-drawer') });
			sheet.style.transition = `transform ${ms}ms var(--ease-drawer)`;
			backdrop.style.transition = `opacity ${ms}ms var(--ease-out)`;
			sheet.style.transform = '';
			backdrop.style.opacity = '';
		}
		if (close && open) opts.onClose();
	}

	// Вернулась на место — дальше переходами снова управляет CSS
	function settle(e: TransitionEvent) {
		if (e.target === sheet && e.propertyName === 'transform' && !drag && isOpen()) clearSheetDrag(sheet, backdrop);
	}

	const on: [string, (e: never) => void][] = [
		['pointerdown', down],
		['pointermove', move],
		['pointerup', release],
		['pointercancel', release],
		['lostpointercapture', release],
		['transitionend', settle],
		['transitioncancel', settle]
	];
	for (const [type, fn] of on) sheet.addEventListener(type, fn as EventListener);
	return () => {
		for (const [type, fn] of on) sheet.removeEventListener(type, fn as EventListener);
	};
}
