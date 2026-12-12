/* Короткое сообщение внизу экрана. Время показа — по длине текста: не меньше
   2,2 с и ~60 мс на знак, ошибка — 5 с. Таймер стоит, пока вкладка скрыта и
   пока на тосте курсор или фокус: holds — причины паузы, left — сколько
   осталось показывать. Вызывается только в браузере. */

export function toastDuration(message: string, error: boolean): number {
	return error ? 5000 : Math.max(2200, message.length * 60);
}

let message = $state('');
let open = $state(false);

const clock = { timer: 0 as ReturnType<typeof setTimeout> | 0, left: 0, since: 0, holds: new Set<string>() };

function tick(): void {
	if (clock.timer) clearTimeout(clock.timer);
	clock.timer = 0;
	if (clock.holds.size || !open) return;
	clock.since = Date.now();
	// После паузы — хотя бы 400 мс: тост не исчезает в миг, когда ушёл курсор
	clock.timer = setTimeout(
		() => {
			clock.timer = 0;
			open = false;
		},
		Math.max(400, clock.left)
	);
}

export const toasts = {
	get message(): string {
		return message;
	},
	get open(): boolean {
		return open;
	}
};

export function toast(text: string, { error = false }: { error?: boolean } = {}): void {
	message = text;
	open = true;
	clock.left = toastDuration(text, error);
	// Вкладка могла открыться в фоне: visibilitychange тогда ещё не приходил
	if (document.hidden) clock.holds.add('hidden');
	tick();
}

export function holdToast(reason: string, on: boolean): void {
	if (on === clock.holds.has(reason)) return;
	if (clock.timer) clock.left -= Date.now() - clock.since;
	if (on) clock.holds.add(reason);
	else clock.holds.delete(reason);
	tick();
}
