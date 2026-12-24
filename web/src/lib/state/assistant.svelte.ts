import { api } from '#lib/api.ts';

/* Помощник ArzonOL AI — состояние разговора старой витрины (aiState, openProductId).
   Сообщения хранятся как текст и выводятся как текст: HTML из ответа модели не исполняется */
export interface ChatMessage {
	type: 'bot' | 'user' | 'error';
	text: string;
}

let open = $state(false);
/* Открыто касанием: фокус в поле не ставится */
let byTouch = false;
let busy = $state(false);
let messages = $state.raw<ChatMessage[]>([]);
let history: { role: 'user' | 'assistant'; content: string }[] = [];
/* Товар, о котором сейчас речь: открытое окно или страница товара */
let productId = $state<string | null>(null);

export const assistant = {
	get open() {
		return open;
	},
	get busy() {
		return busy;
	},
	get messages() {
		return messages;
	},
	get productId() {
		return productId;
	},
	get byTouch() {
		return byTouch;
	},
	setOpen(next: boolean, touch = false) {
		byTouch = touch;
		open = next;
	},
	/* Кнопка помощника. Касанием — фокус в поле не ставим: клавиатура телефона закрыла бы подсказки */
	toggle(e: MouseEvent) {
		assistant.setOpen(!open, e.detail > 0 && matchMedia('(pointer: coarse)').matches);
	},
	setProduct(id: string | null) {
		productId = id;
	},
	say(text: string, type: ChatMessage['type'] = 'bot') {
		messages = [...messages, { type, text }];
	},
	reset() {
		history = [];
		messages = [];
	},

	/* Вопрос модели через /api/ai/chat; сервер без ключа или сбой — локальный ответ
	   по данным каталога и пояснение, почему ответ упрощённый */
	async ask(question: string, lang: string, fallback: (q: string) => string, notes: { offline: string; rateLimit: string }) {
		const value = question.trim();
		if (!value || busy) return;
		assistant.say(value, 'user');
		busy = true;
		let reply: string;
		let note = '';
		try {
			const data = await api<{ reply: string }>('/api/ai/chat', {
				method: 'POST',
				body: { message: value.slice(0, 500), lang, product_id: productId, history: history.slice(-8) }
			});
			reply = typeof data.reply === 'string' && data.reply ? data.reply : fallback(value);
		} catch (err) {
			reply = fallback(value);
			note = (err as { status?: number }).status === 429 ? notes.rateLimit : notes.offline;
		}
		busy = false;
		assistant.say(reply);
		if (note) assistant.say(note, 'error');
		history = [...history, { role: 'user' as const, content: value }, { role: 'assistant' as const, content: reply }].slice(-10);
	}
};
