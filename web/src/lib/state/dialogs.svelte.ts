/* Какие окна аккаунта открыты. Сами окна живут в макете и следят за этим
   состоянием; открыть их можно из любого компонента */
export type AuthMode = 'login' | 'register';

let auth = $state<AuthMode | null>(null);
let alertFor = $state<string | null>(null);
let drawer = $state(false);
let compareModal = $state(false);
let opener: { trigger: HTMLElement | null; byPointer: boolean } = { trigger: null, byPointer: false };

const from = (e?: MouseEvent) => {
	const target = e?.currentTarget instanceof HTMLElement ? e.currentTarget : document.activeElement instanceof HTMLElement ? document.activeElement : null;
	opener = { trigger: target, byPointer: Boolean(e && e.detail > 0) };
};

export const dialogs = {
	get auth() {
		return auth;
	},
	get alertFor() {
		return alertFor;
	},
	get drawer() {
		return drawer;
	},
	get compareModal() {
		return compareModal;
	},
	/* Кто открыл окно — забирается один раз при показе */
	takeOpener() {
		const out = opener;
		opener = { trigger: null, byPointer: false };
		return out;
	},
	openAuth(mode: AuthMode, e?: MouseEvent) {
		if (!auth) from(e);
		auth = mode;
	},
	setAuthMode(mode: AuthMode) {
		auth = mode;
	},
	closeAuth() {
		auth = null;
	},
	openAlert(id: string, e?: MouseEvent) {
		from(e);
		alertFor = id;
	},
	closeAlert() {
		alertFor = null;
	},
	openDrawer(e?: MouseEvent) {
		from(e);
		drawer = true;
	},
	closeDrawer() {
		drawer = false;
	},
	/* Из панели в таблицу: фокус переходит в таблицу, а потом вернётся к тому, кто открыл панель */
	openCompareModal(e?: MouseEvent) {
		if (!drawer) from(e);
		drawer = false;
		compareModal = true;
	},
	closeCompareModal() {
		compareModal = false;
	}
};
