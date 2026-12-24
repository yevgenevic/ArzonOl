<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ALERT } from '#lib/alert.ts';
	import { api, ApiError } from '#lib/api.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { chartDate } from '#lib/catalog/chart.ts';
	import { trackStatus } from '#lib/catalog/prices.ts';
	import { priceChange } from '#lib/catalog/tracking.ts';
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import Lazy from '#lib/components/Lazy.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import TrackHints from '#lib/components/TrackHints.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { productSheet } from '#lib/state/product.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { searchBox } from '#lib/state/search.svelte.ts';
	import { session, type Tracked, type User } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import { helpTitle } from '#lib/seller/words.ts';
	import '#lib/styles/cabinet.css';

	/* Личный кабинет — showCabinet, renderTracked, вкладки, профиль, пароль и
	   активность старой витрины. Только после входа; сервер рисует пустую рамку */
	const i18n = useI18n();
	const { t, tr, money } = i18n;
	const catalog = useCatalog();
	const home = $derived(`/${i18n.lang}`);

	type Tab = 'tracked' | 'activity' | 'settings';
	const TABS: { id: Tab; icon: string; label: string }[] = [
		{ id: 'tracked', icon: 'heart', label: 'cabinet.tabTracked' },
		{ id: 'activity', icon: 'chart', label: 'cabinet.tabActivity' },
		{ id: 'settings', icon: 'user', label: 'cabinet.tabSettings' }
	];
	let tab = $state<Tab>('tracked');
	let tracked = $state.raw<Tracked[] | null>(null);
	let activity = $state.raw<{ viewed: { id: string; brand: string; title: Record<string, string>; image: string; at: string }[]; searches: { query: string; at: string }[] } | null>(null);
	let leaving = $state(new Set<string>());

	const user = $derived(session.user);
	/* /cabinet?seller — страница продавца, /cabinet?seller=help — справка для него. Своего маршрута у неё нет: он сделал бы тяжелее страницу товара */
	const selling = $derived(page.url.searchParams.has('seller'));

	/* Гостю кабинет не положен: окно входа поверх главной */
	$effect(() => {
		if (!session.ready || selling) return;
		if (!session.user) {
			if (signingOut) return; // вышел сам — войти снова не предлагаем, на главную ведёт logout()
			void goto(home, { replaceState: true }).then(() => dialogs.openAuth('login'));
			return;
		}
		void load();
	});

	let signingOut = false;
	let loadedFor = 0;
	async function load() {
		if (!user || loadedFor === user.id) return;
		loadedFor = user.id;
		fillProfile(user);
		await refresh();
		try {
			activity = await api('/api/profile/activity');
		} catch {
			/* не критично */
		}
	}

	async function refresh() {
		await session.settled();
		try {
			({ tracked } = await api<{ tracked: Tracked[] }>('/api/tracked'));
		} catch (err) {
			// Человек выходит или уже вышел: отказ на старый запрос не должен перекрыть «Вы вышли»
			if (signingOut || !session.user) return;
			toast(t(err instanceof ApiError ? err.key : 'error.generic'), { error: true });
		}
	}

	/* Свою цену можно задать и отсюда, в окне товара: окно закрылось — список свежий */
	let alertOpen = false;
	$effect(() => {
		const open = dialogs.alertFor !== null;
		if (alertOpen && !open && loadedFor) void refresh();
		alertOpen = open;
	});

	type Row = { p: Product; target: number | null; current: number | null; gap: number | null; reached: boolean };
	const rows = $derived.by((): Row[] => {
		if (!tracked) return [];
		// Отмеченное сердечком прямо здесь видно сразу, не дожидаясь сервера
		const known = new Set(tracked.map((r) => r.product_id));
		const added = [...session.favorites].filter((id) => !known.has(id)).map((id): Tracked => ({ product_id: id, target_price: null }));
		return [...tracked, ...added]
			.map((r) => {
				const p = catalog.products.find((x) => x.id === r.product_id);
				return p ? { p, target: r.target_price, ...trackStatus(p, r.target_price) } : null;
			})
			.filter((r): r is Row => r !== null)
			.sort((a, b) => {
				const x = a.gap ?? Infinity;
				const y = b.gap ?? Infinity;
				return x === y ? 0 : x - y;
			});
	});

	/* Письма о ценах. Переключатель меняется сразу, отказ сервера возвращает его обратно */
	let lettersBusy = $state(false);
	async function chooseLetters(e: Event & { currentTarget: HTMLInputElement }) {
		const box = e.currentTarget;
		const on = box.checked;
		lettersBusy = true;
		try {
			const { user: next } = await api<{ user: User }>('/api/profile/letters', { method: 'PUT', body: { on } });
			session.setUser(next);
			toast(ALERT[i18n.lang][on ? 'on' : 'off']);
		} catch (err) {
			box.checked = !on;
			toast(t(err instanceof ApiError ? err.key : 'error.generic'), { error: true });
		} finally {
			lettersBusy = false;
		}
	}

	const letter = $derived.by(() => {
		const first = firstGrapheme(user?.name || user?.email || '');
		return /^[\p{L}\p{N}]/u.test(first) ? first.toLocaleUpperCase() : '';
	});

	/* Вкладки по схеме APG: в Tab только активная, стрелки и Home/End переключают */
	function tabKeys(e: KeyboardEvent) {
		const i = TABS.findIndex((x) => x.id === tab);
		const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 } as Record<string, number>)[e.key];
		if (to === undefined) return;
		e.preventDefault();
		switchTab(TABS[(to + TABS.length) % TABS.length].id);
		document.getElementById(`tab-${tab}`)?.focus();
	}

	function switchTab(next: Tab) {
		tab = next;
		// Итог сохранения — ответ на только что сделанное; вернувшись, его не показываем
		if (next !== 'settings') profileMsg = passwordMsg = null;
	}

	/* Удаление сразу видно: строка уходит, не дожидаясь ответа; при ошибке откат и тост */
	async function untrack(id: string, e: MouseEvent) {
		if (leaving.has(id)) return;
		const row = (e.currentTarget as HTMLElement).closest<HTMLElement>('.cab-row');
		if (row && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			const gap = parseFloat(getComputedStyle(row.parentElement!).rowGap) || 0;
			row.style.marginBottom = `${-(row.offsetHeight + gap)}px`;
		}
		leaving = new Set(leaving).add(id);
		const ms = row ? Math.max(...getComputedStyle(row).transitionDuration.split(',').map((v) => parseFloat(v) * (/ms/.test(v) ? 1 : 1000) || 0)) : 0;
		await Promise.all([new Promise((r) => setTimeout(r, ms + 20)), session.untrack(id)]);
		const next = new Set(leaving);
		next.delete(id);
		leaving = next;
		if (leaving.size) return;
		await refresh();
		void session.checkNotifications();
	}

	/* Сервер отдаёт время в UTC без пояса. Год — только если не текущий */
	function formatDate(value: string): string {
		if (!value) return '';
		const date = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(value) ? `${value.replace(' ', 'T')}Z` : value);
		if (Number.isNaN(date.getTime())) return value;
		const sameYear = date.getFullYear() === new Date().getFullYear();
		// Месяцы по-узбекски — свои: Chrome вместо названия пишет «M12»
		if (i18n.lang === 'uz') return chartDate(date.toLocaleDateString('sv'), 'uz') + (sameYear ? '' : `, ${date.getFullYear()}`);
		return new Intl.DateTimeFormat(i18n.lang, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(date);
	}

	/* ---------- Настройки ---------- */
	let profName = $state('');
	let profRegion = $state('');
	let profileMsg = $state<{ ok: boolean; text: string } | null>(null);
	let pwCurrent = $state('');
	let pwNew = $state('');
	let passwordMsg = $state<{ ok: boolean; text: string } | null>(null);

	function fillProfile(u: User) {
		profName = u.name || '';
		profRegion = u.region;
	}

	async function saveProfile(e: SubmitEvent) {
		e.preventDefault();
		profileMsg = null;
		try {
			const { user: next } = await api<{ user: User }>('/api/profile', { method: 'PUT', body: { name: profName.trim(), region: profRegion, lang: i18n.lang } });
			session.setUser(next);
			region.set(next.region);
			profileMsg = { ok: true, text: t('cabinet.saved') };
		} catch (err) {
			profileMsg = { ok: false, text: t(err instanceof ApiError ? err.key : 'error.generic') };
		}
	}

	async function changePassword(e: SubmitEvent) {
		e.preventDefault();
		passwordMsg = null;
		try {
			await api('/api/profile/password', { method: 'POST', body: { current_password: pwCurrent, new_password: pwNew } });
			pwCurrent = pwNew = '';
			passwordMsg = { ok: true, text: t('cabinet.passwordChanged') };
		} catch (err) {
			passwordMsg = { ok: false, text: t(err instanceof ApiError ? err.key : 'error.generic') };
		}
	}

	async function logout() {
		if (signingOut) return;
		signingOut = true;
		try {
			await session.logout();
		} catch (err) {
			signingOut = false;
			toast(t(err instanceof ApiError ? err.key : 'error.generic'), { error: true });
			return;
		}
		loadedFor = 0;
		toast(t('auth.loggedOut'));
		await goto(home);
	}

	function requery(q: string) {
		searchBox.typed = q;
		void goto(`${home}/search?q=${encodeURIComponent(q)}`);
	}
</script>

<Seo title={page.url.searchParams.get('seller') === 'help' ? helpTitle[i18n.lang] : t(selling ? 'cabinet.seller' : 'cabinet.title')} noindex />

{#if selling}
	<div class="cabinet-page--pending"><Lazy load={() => import('#lib/components/seller/SellerPage.svelte')} when /></div>
{:else if user}
	<div class="page">
		<section class="cabinet-page" id="cabinet" aria-labelledby="cabinet-name">
			<div class="cabinet-page__nav">
				<a class="cabinet-page__back-btn" href={home} data-nav="home">
					<svg aria-hidden="true"><use href="#i-arrow-left" /></svg>
					<span>{t('cabinet.back')}</span>
				</a>
				<div class="cabinet-page__badge">
					<svg aria-hidden="true"><use href="#i-shield" /></svg>
					<span>{t('cabinet.title')}</span>
				</div>
			</div>

			<div class="cab-profile-card">
				<div class="cab-profile-card__user">
					<div class="cab-profile-card__avatar" id="cabinet-avatar">{#if letter}{letter}{:else}<svg aria-hidden="true"><use href="#i-user" /></svg>{/if}</div>
					<div class="cab-profile-card__meta">
						<div class="cab-profile-card__name-row">
							<h2 class="cab-profile-card__name" id="cabinet-name">{user.name || user.email.split('@')[0]}</h2>
							<span class="cab-profile-card__role" id="cabinet-role">{t('cabinet.buyer')}</span>
						</div>
						<p class="cab-profile-card__email" id="cabinet-email">{user.email}</p>
					</div>
				</div>

				<div class="cab-profile-card__stats">
					<div class="cab-stat-box">
						<span class="cab-stat-box__val" id="cabinet-count">{rows.length}</span>
						<span class="cab-stat-box__label">{t('cabinet.tracking')}</span>
					</div>
					<div class="cab-stat-box">
						<span class="cab-stat-box__val" id="cabinet-reached">{rows.filter((r) => r.reached).length}</span>
						<span class="cab-stat-box__label">{t('cabinet.reachedCount')}</span>
					</div>
				</div>

				<div class="cab-profile-card__actions">
					<!-- Админ-панель — только тому, у кого есть права -->
					<a class="btn btn--ghost cab-profile-card__admin" id="cabinet-admin" href="/admin?lang={i18n.lang}{catalog.refs.standalone ? '#analytics' : ''}" hidden={!user.isAdmin} data-sveltekit-reload>{t('cabinet.admin')}</a>
					<a class="btn btn--ghost cab-profile-card__admin" id="cabinet-seller" href="{home}/cabinet?seller">{t('cabinet.seller')}</a>
					<button class="btn-cab-logout" type="button" id="cab-logout-btn" onclick={logout}>
						<svg aria-hidden="true"><use href="#i-close" /></svg>
						<span>{t('auth.logout')}</span>
					</button>
				</div>
			</div>

			<div class="cabinet__tabs" role="tablist" aria-label={t('cabinet.tabsAria')} tabindex="-1" onkeydown={tabKeys}>
				{#each TABS as x (x.id)}
					<button class={['cab-tab', tab === x.id && 'is-active']} type="button" role="tab" id="tab-{x.id}" data-tab={x.id} aria-selected={tab === x.id} aria-controls="pane-{x.id}" tabindex={tab === x.id ? 0 : -1} onclick={() => switchTab(x.id)}>
						<svg aria-hidden="true"><use href="#i-{x.icon}" /></svg>
						<span>{t(x.label)}</span>
					</button>
				{/each}
			</div>

			<div class="cabinet__pane" id="pane-tracked" role="tabpanel" aria-labelledby="tab-tracked" hidden={tab !== 'tracked'}>
				{#if catalog.refs.passwordReset && rows.length}
					<label class="letters-choice letters-choice--cabinet">
						<input type="checkbox" id="cabinet-letters" checked={user.priceLetters === true} disabled={lettersBusy} onchange={chooseLetters} />
						<span>{ALERT[i18n.lang].cabinetLetter}</span>
					</label>
				{/if}
				<div class="cabinet__list" id="cabinet-list">
					{#each rows as r (r.p.id)}
						{@const change = priceChange(r.p, i18n.lang)}
						<div class={['cab-row', r.reached && 'is-reached', leaving.has(r.p.id) && 'is-leaving']}>
							<button class="cab-row__open" type="button" data-open={r.p.id} onclick={(e) => productSheet.open(r.p, i18n.lang, e.currentTarget, e.detail > 0)}>
								<img src={r.p.thumbs[0] || r.p.image} srcset={photoSet(r.p.thumbs[0] || r.p.image)} sizes="80px" alt="" loading="lazy" />
								<span class="cab-row__main">
									<span class="cab-row__name">{r.p.brand}, {tr(r.p.title)}</span>
									<span class="cab-row__meta">{r.current === null ? t('sheet.outOfStock') : `${t('cabinet.now')} ${money(r.current)}`}</span>
									{#if change}<span class={['cab-row__trend', !change.down && 'is-flat']}>{change.text}</span>{/if}
								</span>
							</button>
							<span class="cab-row__target">
								{#if r.target}
									<span class="cab-row__goal">{t('cabinet.goal')} {money(r.target)}</span>
									{#if r.gap !== null}
										<span class={['cab-row__gap', r.reached && 'is-ok']}>{r.reached ? t('cabinet.reached') : `${t('cabinet.left')} ${money(r.gap)}`}</span>
									{/if}
								{:else}
									<span class="cab-row__gap">{t('cabinet.noGoal')}</span>
								{/if}
							</span>
							<button class="cab-row__del" type="button" data-untrack={r.p.id} aria-label={t('compare.remove')} onclick={(e) => untrack(r.p.id, e)}>
								<svg aria-hidden="true"><use href="#i-trash" /></svg>
							</button>
						</div>
					{/each}
				</div>
				<TrackHints empty={!rows.length} ready={tracked !== null} />
			</div>

			<div class="cabinet__pane" id="pane-activity" role="tabpanel" aria-labelledby="tab-activity" hidden={tab !== 'activity'}>
				<div class="cab-cols">
					<div class="cab-card">
						<h3 class="cab-sub">{t('cabinet.recentViews')}</h3>
						<div id="cabinet-viewed">
							{#each activity?.viewed ?? [] as v, i (i)}
								{@const p = catalog.products.find((x) => x.id === v.id)}
								<button class="cab-mini" type="button" data-open={v.id} onclick={(e) => p && productSheet.open(p, i18n.lang, e.currentTarget, e.detail > 0)}>
									<img src={v.image} srcset={photoSet(v.image)} sizes="64px" alt="" loading="lazy" />
									<span class="cab-mini__text">
										<span class="cab-mini__name">{v.brand}, {tr(v.title as never)}</span>
										<span class="cab-mini__date">{formatDate(v.at)}</span>
									</span>
								</button>
							{:else}
								<p class="cab-msg">{t('cabinet.noActivity')}</p>
							{/each}
						</div>
					</div>
					<div class="cab-card">
						<h3 class="cab-sub">{t('cabinet.recentSearches')}</h3>
						<div id="cabinet-searches">
							{#each activity?.searches ?? [] as sq, i (i)}
								<button class="cab-query" type="button" data-requery={sq.query} onclick={() => requery(sq.query)}>
									<span class="cab-query__text">{sq.query}</span><span class="cab-mini__date">{formatDate(sq.at)}</span>
								</button>
							{:else}
								<p class="cab-msg">{t('cabinet.noActivity')}</p>
							{/each}
						</div>
					</div>
				</div>
			</div>

			<div class="cabinet__pane" id="pane-settings" role="tabpanel" aria-labelledby="tab-settings" hidden={tab !== 'settings'}>
				<div class="cab-cols">
					<form class="cab-form cab-card" id="profile-form" onsubmit={saveProfile}>
						<h3 class="cab-sub">{t('cabinet.myData')}</h3>
						<div class="form-row">
							<label class="form-label" for="prof-name">{t('auth.nameLabel')}</label>
							<input class="form-input" id="prof-name" type="text" maxlength="80" bind:value={profName} />
						</div>
						<div class="form-row">
							<label class="form-label" for="prof-region">{t('cabinet.region')}</label>
							<div class="select-wrap">
								<select class="select" id="prof-region" bind:value={profRegion}>
									{#each catalog.refs.regions as r (r.id)}<option value={r.id}>{tr(r.name)}</option>{/each}
								</select>
								<svg class="select-arrow" aria-hidden="true"><use href="#i-chevron-down" /></svg>
							</div>
						</div>
						<p class={['cab-msg', profileMsg?.ok && 'is-ok', profileMsg && !profileMsg.ok && 'is-error']} id="profile-msg" hidden={!profileMsg}>{profileMsg?.text}</p>
						<button class="btn btn--primary" type="submit">{t('cabinet.save')}</button>
					</form>

					{#if catalog.refs.standalone}
						<div class="cab-form cab-card" id="demo-card">
							<h3 class="cab-sub">{t('cabinet.demoTitle')}</h3>
							<p class="cab-demo-note">{t('auth.demoNote')}</p>
						</div>
					{:else}
					<form class="cab-form cab-card" id="password-form" onsubmit={changePassword}>
						<h3 class="cab-sub">{t('cabinet.changePassword')}</h3>
						<div class="form-row">
							<label class="form-label" for="pw-current">{t('cabinet.currentPassword')}</label>
							<input class="form-input" id="pw-current" type="password" required autocomplete="current-password" bind:value={pwCurrent} />
						</div>
						<div class="form-row">
							<label class="form-label" for="pw-new">{t('cabinet.newPassword')}</label>
							<input class="form-input" id="pw-new" type="password" required minlength="6" autocomplete="new-password" bind:value={pwNew} />
						</div>
						<p class={['cab-msg', passwordMsg?.ok && 'is-ok', passwordMsg && !passwordMsg.ok && 'is-error']} id="password-msg" hidden={!passwordMsg}>{passwordMsg?.text}</p>
						<button class="btn btn--ghost" type="submit">{t('cabinet.save')}</button>
					</form>
					{/if}
				</div>
			</div>
		</section>
	</div>
{:else}
	<!-- Сессия ещё не проверена: место под кабинет занято заранее, иначе подвал
	     стоит наверху и уезжает вниз, когда кабинет появляется -->
	<div class="page">
		<section class="cabinet-page cabinet-page--pending" aria-busy="true" aria-label={t('cabinet.title')}></section>
	</div>
{/if}
