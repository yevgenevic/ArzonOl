<script lang="ts">
	import { page } from '$app/state';
	import { api, ApiError } from '#lib/api.ts';
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { groupDigits, priceRange } from '#lib/seller/input.ts';
	import { fill, form, sellerTexts } from '#lib/seller/texts.ts';
	import type { Cabinet, SellerItem } from '#lib/seller/types.ts';
	import { helpTitle } from '#lib/seller/words.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import SellerContacts from './SellerContacts.svelte';
	import SellerEditor from './SellerEditor.svelte';
	import SellerForm from './SellerForm.svelte';
	import SellerGoods from './SellerGoods.svelte';
	import SellerHelp from './SellerHelp.svelte';
	import SellerIcon from './SellerIcon.svelte';
	import SellerStats from './SellerStats.svelte';
	import '#lib/styles/seller.css';

	/* Страница продавца: /cabinet?seller. Гостю — как это устроено, без заявки — форма,
	   после одобрения — свои цены. Отдельного маршрута нет намеренно: он дробит общий код
	   витрины, и страница товара тяжелеет */
	const i18n = useI18n();
	const catalog = useCatalog();
	const s = $derived(sellerTexts[i18n.lang]);
	const home = $derived(`/${i18n.lang}`);
	const demo = Boolean(catalog.refs.standalone);
	const help = $derived(page.url.searchParams.get('seller') === 'help');

	let data = $state.raw<Cabinet | null>(null);
	let failed = $state('');
	/* Форма поверх остального: правка отправленной заявки, а в демо — показ заявки */
	let formOpen = $state(false);
	let tab = $state<'goods' | 'stats' | 'settings'>('goods');
	let editing = $state.raw<SellerItem | 'new' | null>(null);

	const seller = $derived(data?.seller ?? null);
	const offers = $derived(data?.offers ?? []);
	const views = $derived(offers.reduce((all, o) => all + o.views, 0));
	const contacts = $derived(offers.reduce((all, o) => all + o.contacts, data?.shopContacts ?? 0));
	const city = $derived(catalog.refs.regions.find((r) => r.id === seller?.region));

	$effect(() => {
		if (session.user) void load();
		else data = null;
	});

	async function load() {
		failed = '';
		try {
			data = await api<Cabinet>('/api/seller');
		} catch (err) {
			failed = say(err);
		}
	}

	function say(err: unknown): string {
		if (!(err instanceof ApiError)) return i18n.t('error.generic');
		if (err.detail === 'view-only') return s.error.viewOnly;
		const range = priceRange(err.detail);
		if (range) return fill(s.error.range, { low: groupDigits(range.low), high: groupDigits(range.high) });
		return i18n.t(err.key);
	}

	/* Любое действие продавца: сервер отвечает всем кабинетом сразу. Возвращает текст ошибки */
	async function send(path: string, method: string, body: unknown, done: string): Promise<string> {
		try {
			data = await api<Cabinet>(`/api/seller/${path}`, { method, body });
			formOpen = false;
			toast(done);
			// Кнопка заявки внизу длинной формы, а ответ на неё — вверху
			if (path === 'apply') scrollTo(0, 0);
			void session.reloadProducts(); // свои новые цены видны на сайте сразу
			return '';
		} catch (err) {
			return say(err);
		}
	}

	const TABS = ['goods', 'stats', 'settings'] as const;
	function tabKeys(e: KeyboardEvent) {
		const i = TABS.indexOf(tab);
		const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 } as Record<string, number>)[e.key];
		if (to === undefined) return;
		e.preventDefault();
		tab = TABS[(to + TABS.length) % TABS.length];
		document.getElementById(`seller-tab-${tab}`)?.focus();
	}
</script>

{#snippet how()}
	<ol class="seller-how" aria-label={s.howTitle}>
		{#each s.how as [title, text], i (i)}
			<li><span class="seller-how__n" aria-hidden="true">{i + 1}</span><span><b>{title}</b><span>{text}</span></span></li>
		{/each}
	</ol>
{/snippet}

{#snippet more()}
	<a class="seller-more" href="{home}/cabinet?seller=help">{helpTitle[i18n.lang]}<SellerIcon name="next" /></a>
{/snippet}

{#snippet notice(icon: string, title: string, text: string, reason = '')}
	<div class="seller-notice">
		<span class="seller-notice__icon"><svg aria-hidden="true"><use href="#i-{icon}" /></svg></span>
		<h1 class="seller__title">{title}</h1>
		<p>{text}</p>
		{#if reason}<p class="seller-notice__reason"><b>{s.reason}</b> {reason}</p>{/if}
		{#if icon === 'check'}<button class="btn btn--ghost" type="button" onclick={() => (formOpen = true)}>{s.fix}</button>{/if}
	</div>
{/snippet}

<div class="page">
	<section class="seller" id="seller" aria-busy={Boolean(session.user) && !data && !failed}>
		<div class={['seller__nav', help && 'is-help']}>
			<a class="seller__back" href={help ? `${home}/cabinet?seller` : session.user ? `${home}/cabinet` : home}>
				<svg aria-hidden="true"><use href="#i-arrow-left" /></svg><span>{help ? (seller ? i18n.t('cabinet.seller') : s.become) : session.user ? s.back : s.home}</span>
			</a>
		</div>

		{#if demo && data && !help}
			<div class="seller-demo">
				<p>{s.demo}</p>
				<div class="seller-demo__switch" role="group">
					<button type="button" aria-pressed={!formOpen} onclick={() => (formOpen = false)}>{s.demoCabinet}</button>
					<button type="button" aria-pressed={formOpen} onclick={() => (formOpen = true)}>{s.demoForm}</button>
				</div>
			</div>
		{/if}

		{#if help}
			<SellerHelp {s} next={{ href: `${home}/cabinet?seller`, text: seller ? i18n.t('cabinet.seller') : s.send }} />
		{:else if !session.ready}
			<!-- Кто это, ещё не известно -->
		{:else if !session.user}
			<div class="seller-intro">
				<div>
					<h1 class="seller__title">{s.become}</h1>
					<p class="seller__sub">{s.introSub}</p>
					<div class="seller-intro__actions">
						{#if !demo}<button class="btn btn--primary" type="button" onclick={(e) => dialogs.openAuth('register', e)}>{s.register}</button>{/if}
						<button class={['btn', demo ? 'btn--primary' : 'btn--ghost']} type="button" onclick={(e) => dialogs.openAuth('login', e)}>{demo ? i18n.t('auth.demoEnter') : s.login}</button>
					</div>
					{@render more()}
				</div>
				{@render how()}
			</div>
		{:else if failed}
			<div class="seller-notice"><p>{failed}</p><button class="btn btn--ghost" type="button" onclick={load}>{i18n.t('boot.retry')}</button></div>
		{:else if data && (!seller || formOpen || seller.status === 'rejected')}
			<div class="seller-apply">
				<div>
					<h1 class="seller__title">{seller?.status === 'rejected' ? s.rejectedTitle : s.become}</h1>
					<p class="seller__sub">{seller?.status === 'rejected' ? s.rejectedText : s.becomeSub}</p>
					{#if seller?.status === 'rejected' && seller.note}<p class="seller-notice__reason"><b>{s.reason}</b> {seller.note}</p>{/if}
					<SellerForm seller={demo ? null : seller} {s} {send} />
				</div>
				<aside class="seller-apply__side">
					<h2>{s.howTitle}</h2>
					{@render how()}
					{@render more()}
				</aside>
			</div>
		{:else if seller?.status === 'pending'}
			{@render notice('check', s.pendingTitle, s.pendingText)}
		{:else if seller?.status === 'paused'}
			{@render notice('eye-off', s.pausedTitle, s.pausedText, seller.note)}
		{:else if seller}
			<header class="seller-head">
				<span class="seller-head__avatar" aria-hidden="true">{firstGrapheme(seller.name).toLocaleUpperCase()}</span>
				<div class="seller-head__who">
					<h1>{seller.name}</h1>
					<span class="seller-head__badge"><svg aria-hidden="true"><use href="#i-check" /></svg>{s.checked}</span>
					<p class="seller-head__place"><svg aria-hidden="true"><use href="#i-map-pin" /></svg><span>{city ? `${i18n.tr(city.name)}, ` : ''}{seller.address}</span></p>
				</div>
				<dl class="seller-head__nums">
					<div><dt>{form(s.count, offers.length, i18n.lang)}</dt><dd>{offers.length}</dd></div>
					<div><dt>{form(s.views, views, i18n.lang)} <span>{s.month}</span></dt><dd>{views}</dd></div>
					<div><dt>{form(s.contacts, contacts, i18n.lang)} <span>{s.month}</span></dt><dd>{contacts}</dd></div>
				</dl>
				<p class="seller-head__month">{s.monthNote}</p>
			</header>

			<div class="seller-tabs" role="tablist" aria-label={i18n.t('cabinet.seller')} tabindex="-1" onkeydown={tabKeys}>
				{#each TABS as id (id)}
					<button type="button" role="tab" id="seller-tab-{id}" aria-selected={tab === id} aria-controls="seller-pane" tabindex={tab === id ? 0 : -1} onclick={() => (tab = id)}>{s.tabs[id]}</button>
				{/each}
			</div>

			<div id="seller-pane" role="tabpanel" aria-labelledby="seller-tab-{tab}">
				{#if tab === 'goods'}
					<SellerGoods data={data!} {s} {send} onEdit={(item) => (editing = item)} />
				{:else if tab === 'stats'}
					<SellerStats data={data!} {s} />
				{:else}
					<SellerContacts {seller} {s} {send} />
				{/if}
			</div>
			{@render more()}
		{/if}
	</section>
</div>

{#if editing && data?.seller}
	<SellerEditor item={editing === 'new' ? null : editing} {data} {s} {send} onClose={() => (editing = null)} />
{/if}
