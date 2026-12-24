import { SvelteSet } from 'svelte/reactivity';
import { api } from '../api.ts';
import { VIEWED_KEY } from '../analytics.ts';
import { readStored, strings as ids, writeStored } from '../storage.ts';
import type { Product } from '../types.ts';

/* Сессия покупателя — перенос restoreSession, doAuth, logout, pullUserData,
   toggleFav/syncFav, saveCompare/flushCompare и уведомлений из
   frontend/assets/js/app.js. Сервер всегда рисует гостевую страницу: открытые
   цены приходят только ответом API в браузер. Всё здесь работает только в
   браузере; на сервере модуль ничего не читает и не меняет (init не вызывается). */

export interface User {
	id: number;
	email: string;
	name: string | null;
	region: string;
	lang: string;
	isAdmin: boolean;
	/* Письма о ценах; null — ещё не выбирал */
	priceLetters?: boolean | null;
}

export interface Tracked {
	product_id: string;
	target_price: number | null;
	contact?: string | null;
}

export interface Notification {
	product_id: string;
	target: number;
	current: number;
}

/* Больше четырёх колонок таблица не вмещает, и сервер больше не примет */
export const COMPARE_LIMIT = 4;
const MEMBER_KEY = 'arzonol:member';
const NOTIF_DISMISSED_KEY = 'arzonol:notif-dismissed';
const UNSAVED_KEY = 'arzonol:unsaved';

let user = $state<User | null>(null);
/* Ждём ответа /me, а прошлый раз человек был вошедшим: вместо приглашения войти — заглушки */
let pending = $state(false);
/* init закончился: известно, вошёл человек или нет */
let ready = $state(false);
let products = $state.raw<Product[] | null>(null);
let notifications = $state.raw<Notification[]>([]);
const favorites = new SvelteSet<string>();
const compare = new SvelteSet<string>();

/* Сообщения о фоновых сбоях — переведённым тостом (подключает макет) */
let say: (key: string, error?: boolean) => void = () => {};

function persist() {
	writeStored('arzonol:favorites', [...favorites]);
	writeStored('arzonol:compare', [...compare]);
	writeStored(UNSAVED_KEY, [[...unsaved.fav], [...unsaved.compare]]);
}

function setMember(on: boolean) {
	try {
		if (on) localStorage.setItem(MEMBER_KEY, '1');
		else localStorage.removeItem(MEMBER_KEY);
	} catch {
		/* приватный режим */
	}
}

function replace(set: SvelteSet<string>, list: Iterable<string>) {
	set.clear();
	for (const id of list) set.add(id);
}

/* Вход и выход меняют номер: ответ на вопрос, заданный до них, уже неверен.
   Иначе ответ гостю, пришедший после входа, закрывал бы открытые цены */
let turn = 0;

/* false — ответ устарел */
async function loadProducts(): Promise<boolean> {
	const asked = turn;
	const data = await api<{ unlocked: boolean; products: Product[] }>('/api/products');
	if (asked !== turn) return false;
	products = data.unlocked ? data.products : null;
	return true;
}

/* Нажатое, чего сервер ещё не подтвердил. Его ответ об этом не знает и стёр бы
   отметку, а страницу могут закрыть раньше, чем запрос уйдёт: храним до следующей */
let pulling = false;
/* Уходя со страницы, браузер обрывает запросы. Это не отказ сервера: откатывать нельзя */
let leaving = false;
const unsaved = { fav: new Set<string>(), compare: new Set<string>() };

/* Отслеживаемые и сравнение переезжают на сервер, как только человек вошёл */
async function pullUserData() {
	if (!user) return;
	const asked = turn;
	pulling = true;
	let saved: Set<string> | null = null;
	try {
		const [{ tracked }, { compare: list }] = await Promise.all([
			api<{ tracked: Tracked[] }>('/api/tracked'),
			api<{ compare: string[] }>('/api/compare')
		]);
		if (asked !== turn) return;
		// Отметки, которые ещё сохраняются, — свежее ответа: их не затираем
		saved = new Set(tracked.map((r) => r.product_id));
		const next = new Set(saved);
		for (const id of [...favSync.keys(), ...unsaved.fav]) {
			if (favorites.has(id)) next.add(id);
			else next.delete(id);
		}
		replace(favorites, next);
		compareConfirmed = [...list];
		const picked = [...unsaved.compare].filter((id) => compare.has(id)).slice(-COMPARE_LIMIT);
		replace(compare, [...list.filter((id) => !unsaved.compare.has(id)).slice(0, COMPARE_LIMIT - picked.length), ...picked]);
		persist();
	} catch {
		/* не критично для показа каталога */
		if (asked !== turn) return;
	}
	pulling = false;
	for (const id of unsaved.fav) void syncFav(id, saved ? saved.has(id) : !favorites.has(id));
	// Список с сервера не пришёл — свой не отправляем: он стёр бы сохранённое раньше
	if (saved && unsaved.compare.size) saveCompare();
}

/* ---------- Уведомления о достигнутой цене ---------- */

const notifKey = (n: Notification) => `${n.product_id}:${n.target}`;

async function checkNotifications() {
	if (!user) return;
	try {
		const { notifications: list } = await api<{ notifications: Notification[] }>('/api/notifications');
		// Закрытую плашку опрос раз в минуту не возвращает. Новая цель — новый ключ
		const dismissed = new Set(ids(readStored([NOTIF_DISMISSED_KEY], [])));
		if (user) notifications = list.filter((n) => !dismissed.has(notifKey(n)));
	} catch {
		/* не критично */
	}
}

/* ---------- Отслеживание ---------- */

/* Запросы по одному товару идут строго друг за другом, и на сервер уходит
   последнее намерение. Ошибка — откат к тому, что сервер подтвердил */
const favSync = new Map<string, { confirmed: boolean; done: Promise<void> }>();

function syncFav(id: string, before: boolean): Promise<void> {
	const running = favSync.get(id);
	if (running) return running.done;
	const sync = { confirmed: before, done: Promise.resolve() };
	favSync.set(id, sync);
	sync.done = (async () => {
		try {
			while (user && favorites.has(id) !== sync.confirmed) {
				const want = favorites.has(id);
				await (want
					? api('/api/tracked', { method: 'POST', body: { product_id: id } })
					: api(`/api/tracked/${encodeURIComponent(id)}`, { method: 'DELETE' }));
				sync.confirmed = want;
			}
		} catch (err) {
			console.error('Не удалось сохранить отслеживание:', err);
			// После выхода откатывать нечего — данные пользователя уже стёрты
			if (user && !leaving) {
				setFav(id, sync.confirmed);
				say('toast.saveFailed', true);
			}
		} finally {
			favSync.delete(id);
			if (user && !leaving) {
				unsaved.fav.delete(id);
				persist();
			}
		}
	})();
	return sync.done;
}

function setFav(id: string, on: boolean) {
	if (on) favorites.add(id);
	else favorites.delete(id);
	persist();
}

/* ---------- Сравнение ---------- */

/* PUT отправляет весь список: в полёте не больше одного запроса, изменения за
   это время уходят следующим — побеждает последнее. Ошибка — откат */
let compareConfirmed: string[] | null = null;
let compareSaving = false;
let compareDirty = false;

function saveCompare() {
	persist();
	if (!user || pulling) return;
	compareDirty = true;
	if (!compareSaving) void flushCompare();
}

async function flushCompare() {
	compareSaving = true;
	try {
		while (compareDirty && user) {
			compareDirty = false;
			const list = [...compare];
			await api('/api/compare', { method: 'PUT', body: list });
			compareConfirmed = list;
			if (!compareDirty) unsaved.compare.clear();
			persist();
		}
	} catch (err) {
		console.error('Не удалось сохранить сравнение:', err);
		compareDirty = false;
		if (user && !leaving) {
			if (compareConfirmed) {
				replace(compare, compareConfirmed);
				unsaved.compare.clear();
				persist();
			}
			say('toast.saveFailed', true);
		}
	} finally {
		compareSaving = false;
	}
}

let unlockTimer: ReturnType<typeof setTimeout> | undefined;
let pollTimer: ReturnType<typeof setInterval> | undefined;

/* Цены открылись впервые: цена, выгода, график и предложения проявляются по
   очереди (.is-unlocking в theme-tsennik.css). Только в момент входа */
function playUnlock() {
	const root = document.documentElement;
	clearTimeout(unlockTimer);
	root.classList.add('is-unlocking');
	unlockTimer = setTimeout(() => root.classList.remove('is-unlocking'), 900);
}

function wipe() {
	turn++;
	pulling = false;
	user = null;
	products = null;
	notifications = [];
	favorites.clear();
	compare.clear();
	unsaved.fav.clear();
	unsaved.compare.clear();
	compareConfirmed = null;
	// Компьютер бывает общим: следующему чужие просмотры не показываем
	writeStored(VIEWED_KEY, []);
	persist();
}

export const session = {
	get user(): User | null {
		return user;
	},
	get unlocked(): boolean {
		return products !== null;
	},
	get pending(): boolean {
		return pending;
	},
	get ready(): boolean {
		return ready;
	},
	/* Точно гость. Пока вход проверяется, вошедшему нельзя предлагать войти ещё раз */
	get guest(): boolean {
		return !user && !pending;
	},
	get products(): Product[] | null {
		return products;
	},
	get notifications(): Notification[] {
		return notifications;
	},
	favorites,
	compare,

	configure(options: { say: (key: string, error?: boolean) => void }) {
		say = options.say;
	},

	/* После монтирования макета: сохранённые списки, сессия, открытые цены */
	async init(): Promise<void> {
		try {
			localStorage.removeItem('arzonol:token'); // старые сессии, читаемые скриптом, больше не нужны
			pending = localStorage.getItem(MEMBER_KEY) === '1';
		} catch {
			/* хранилище закрыто */
		}
		replace(favorites, ids(readStored(['arzonol:favorites', 'bozor:favorites'], [])));
		replace(compare, ids(readStored(['arzonol:compare', 'bozor:compare'], [])).slice(0, COMPARE_LIMIT));
		const [fav, picks] = readStored<unknown[]>([UNSAVED_KEY], []);
		for (const id of ids(fav)) unsaved.fav.add(id);
		for (const id of ids(picks)) unsaved.compare.add(id);
		addEventListener('pagehide', () => (leaving = true));
		// «Назад» возвращает ту же страницу из памяти. Оборванное уже сохранила следующая —
		// берём свежее состояние
		addEventListener('pageshow', () => {
			if (leaving && unsaved.fav.size + unsaved.compare.size) location.reload();
			else leaving = false;
		});
		const asked = turn;
		try {
			// Сначала каталог: цены открывает cookie, и гостю он отвечает 200.
			// /me — только когда цены открыты: гостю 401 в консоль не нужен
			const fresh = await loadProducts();
			if (!fresh) {
				// Человек вошёл, пока шёл ответ гостю: остальное загрузит вход
			} else if (products) {
				pending = true;
				const { user: me } = await api<{ user: User }>('/api/auth/me');
				if (asked === turn) {
					user = me;
					setMember(true);
					await pullUserData();
					void checkNotifications();
				}
			} else {
				setMember(false);
			}
		} catch (error) {
			if (asked === turn && (error as { status?: number }).status === 401) {
				setMember(false);
				products = null;
			}
		} finally {
			// Вход не подтвердился: сердечки, нажатые за это время, сохранить некуда
			if (!user && !leaving && unsaved.fav.size) {
				for (const id of unsaved.fav) setFav(id, !favorites.has(id));
				unsaved.fav.clear();
				persist();
				say('toast.saveFailed', true);
			}
			pending = false;
			ready = true;
			document.documentElement.classList.remove('is-member-pending');
		}
		clearInterval(pollTimer);
		pollTimer = setInterval(() => {
			if (!document.hidden) void checkNotifications();
		}, 60000);
	},

	/* Ошибку бросает вызывающему: она показывается у формы. false — вход ещё не состоялся:
	   сервер отправил код на почту и ждёт регистрацию вместе с ним */
	async auth(mode: 'login' | 'register' | 'reset', payload: Record<string, string>): Promise<boolean> {
		const { user: me } = await api<{ user?: User }>(`/api/auth/${mode}`, { method: 'POST', body: payload });
		if (!me) return false;
		turn++;
		user = me;
		setMember(true);
		const wasUnlocked = products !== null;
		// Выбранное гостем для сравнения остаётся с ним после входа
		unsaved.compare.clear();
		for (const id of compare) unsaved.compare.add(id);
		persist();
		await loadProducts();
		await pullUserData();
		if (!wasUnlocked && products) playUnlock();
		void checkNotifications();
		return true;
	},

	async logout(): Promise<void> {
		await api('/api/auth/logout', { method: 'POST' });
		setMember(false);
		wipe();
	},

	/* Сервер ответил 401 посреди работы: сессия кончилась */
	expire() {
		setMember(false);
		wipe();
	},

	setUser(next: User) {
		user = next;
	},

	/* Продавец поменял цену: в каталоге она видна ему сразу */
	async reloadProducts(): Promise<void> {
		await loadProducts().catch(() => {});
	},

	/* Возвращает новое состояние. Гостю ♡ открывает вход — это решает вызывающий */
	toggleFavorite(id: string): boolean {
		const on = favorites.has(id);
		unsaved.fav.add(id);
		setFav(id, !on);
		if (user && !pulling) void syncFav(id, on);
		return !on;
	},

	/* Отметки, которые ещё сохраняются, дошли: список с сервера уже будет с ними */
	async settled(): Promise<void> {
		await Promise.all([...favSync.values()].map((sync) => sync.done));
	},

	/* Удаление из кабинета: промис — когда сервер принял или случился откат */
	untrack(id: string): Promise<void> {
		const before = favorites.has(id);
		unsaved.fav.add(id);
		setFav(id, false);
		return syncFav(id, before);
	},

	/* Своя цена: запись на сервере — сразу, ошибка — у формы */
	async track(id: string, target: number | null, letters?: boolean): Promise<void> {
		await api('/api/tracked', { method: 'POST', body: { product_id: id, target_price: target, letters } });
		setFav(id, true);
		void checkNotifications();
	},

	/* Как ♡: удалённое помнится, пока сервер не подтвердит, — иначе его ответ, отправленный
	   раньше, вернул бы список. Отказ возвращает товар и говорит об этом */
	clearFavorites(): void {
		const list = [...favorites];
		if (user || pending) for (const id of list) unsaved.fav.add(id);
		favorites.clear();
		persist();
		if (user && !pulling) for (const id of list) void syncFav(id, true);
	},

	/* 'added' | 'removed' | 'full' — что сказать человеку */
	toggleCompare(id: string): 'added' | 'removed' | 'full' {
		const on = compare.has(id);
		if (!on && compare.size >= COMPARE_LIMIT) return 'full';
		if (on) compare.delete(id);
		else compare.add(id);
		unsaved.compare.add(id);
		saveCompare();
		return on ? 'removed' : 'added';
	},

	clearCompare(): void {
		for (const id of compare) unsaved.compare.add(id);
		compare.clear();
		saveCompare();
	},

	checkNotifications,

	dismissNotifications(): void {
		const keys = new Set([...ids(readStored([NOTIF_DISMISSED_KEY], [])), ...notifications.map(notifKey)]);
		writeStored(NOTIF_DISMISSED_KEY, [...keys].slice(-100));
		notifications = [];
	}
};
