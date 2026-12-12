/* Общая механика окон поверх страницы — перенос revealOverlay, dismissOverlay,
   openDialog, closeDialog и trapFocus из frontend/assets/js/app.js. Окно — элемент
   .overlay с атрибутом hidden; появление и уход рисует CSS по классу is-open.
   Всё здесь работает только в браузере. */
const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function focusablesIn(root: HTMLElement): HTMLElement[] {
	return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
		(el) => el.tabIndex >= 0 && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)
	);
}

/* Сколько идёт уход окна — самый долгий переход у оверлея и его детей. Берём
   из CSS: таймер не разойдётся с переходами и при reduced-motion */
function exitDuration(overlay: HTMLElement): number {
	const toMs = (list: string) => list.split(',').map((v) => (parseFloat(v) || 0) * (/ms\s*$/.test(v) ? 1 : 1000));
	let longest = 0;
	for (const el of [overlay, ...overlay.children]) {
		const style = getComputedStyle(el);
		const durations = toMs(style.transitionDuration);
		const delays = toMs(style.transitionDelay);
		durations.forEach((d, i) => {
			longest = Math.max(longest, d + delays[i % delays.length]);
		});
	}
	return longest;
}

/* Пока окно открыто, остальная страница недоступна ни мыши, ни клавиатуре */
const BACKGROUND = ['.shell', '.topnav'];
const setBackgroundInert = (on: boolean) =>
	BACKGROUND.forEach((selector) => document.querySelector(selector)?.toggleAttribute('inert', on));

/* Окна бывают друг над другом (подписка на цену поверх товара): клавиши
   слушает только верхнее, фон и прокрутка освобождаются, когда закрыто последнее */
const stack: object[] = [];
const scrollLocks = new Set<object>();
const top = () => stack[stack.length - 1];
function release(id: object) {
	const i = stack.indexOf(id);
	if (i >= 0) stack.splice(i, 1);
	setBackgroundInert(stack.length > 0);
}
function unlockScroll(id: object) {
	scrollLocks.delete(id);
	if (!scrollLocks.size) document.body.classList.remove('no-scroll');
}

export interface Overlay {
	/* Окно на экране, включая время ухода */
	readonly open: boolean;
	/* Открыто и не уходит: во время ухода open ещё true, а active — уже false */
	readonly active: boolean;
	/* trigger — элемент, открывший окно: ему вернётся фокус. byPointer — открыто
	   мышью или касанием: фокус ставится на само окно, без обводки крестика */
	show(trigger?: HTMLElement | null, byPointer?: boolean): void;
	hide(): void;
	attach(node: HTMLElement): void;
}

/* onEscape — своя реакция на Esc (окно товара закрывается через историю) */
/* panel — выдвижная панель (.drawer): видимость ведёт сам класс is-open,
   атрибут hidden не ставится, класс меняется сразу */
export function createOverlay(options: { lockScroll?: boolean; onEscape?: () => void; panel?: boolean } = {}): Overlay {
	let node: HTMLElement | undefined;
	let open = $state(false);
	let active = false; // открыто и не уходит
	let trigger: HTMLElement | null = null;
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	let openFrame = 0;
	let focusFrame = 0;
	const id = {};

	function onkeydown(e: KeyboardEvent) {
		if (!node || !active || top() !== id) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			if (options.onEscape) options.onEscape();
			else hide();
		} else if (e.key === 'Tab') {
			// Tab ходит по кругу внутри окна
			const items = focusablesIn(node);
			if (!items.length) return;
			const first = items[0];
			const last = items[items.length - 1];
			if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		}
	}

	function show(from: HTMLElement | null = null, byPointer = false) {
		if (!node || active) return;
		const overlay = node;
		// Окно можно открыть заново, пока оно ещё уходит: отменяем отложенное скрытие
		clearTimeout(closeTimer);
		cancelAnimationFrame(openFrame);
		delete overlay.dataset.closing;
		if (options.panel) {
			overlay.classList.add('is-open');
			overlay.setAttribute('aria-hidden', 'false');
		} else {
			overlay.hidden = false;
			// Закрытое состояние должно успеть посчитаться, иначе снятие hidden и
			// is-open попадут в один пересчёт стилей и окно появится без перехода
			void overlay.offsetWidth;
			openFrame = requestAnimationFrame(() => {
				if (!overlay.hidden) overlay.classList.add('is-open');
			});
		}

		active = true;
		open = true;
		trigger = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
		if (options.lockScroll) {
			scrollLocks.add(id);
			document.body.classList.add('no-scroll');
		}
		stack.push(id);
		setBackgroundInert(true);
		addEventListener('keydown', onkeydown);

		// ждём кадр: до снятия hidden элементы ещё не имеют размеров
		focusFrame = requestAnimationFrame(() => {
			if (!active) return;
			const first = focusablesIn(overlay)[0];
			if (byPointer || !first) {
				if (!overlay.hasAttribute('tabindex')) overlay.setAttribute('tabindex', '-1');
				overlay.focus({ preventScroll: true });
			} else {
				first.focus();
			}
		});
	}

	function hide() {
		if (!node || !active) return;
		const overlay = node;
		active = false;
		cancelAnimationFrame(openFrame);
		cancelAnimationFrame(focusFrame);
		clearTimeout(closeTimer);
		removeEventListener('keydown', onkeydown);
		release(id);
		trigger?.focus();
		trigger = null;

		overlay.dataset.closing = 'true';
		overlay.classList.remove('is-open');
		if (options.panel) overlay.setAttribute('aria-hidden', 'true');
		// +20 мс — таймер не обгоняет последний кадр перехода
		closeTimer = setTimeout(() => {
			if (active) return;
			if (!options.panel) overlay.hidden = true;
			delete overlay.dataset.closing;
			open = false;
			if (options.lockScroll) unlockScroll(id);
		}, exitDuration(overlay) + 20);
	}

	return {
		get active() {
			return active;
		},
		get open() {
			return open;
		},
		show,
		hide,
		attach(element) {
			node = element;
		}
	};
}
