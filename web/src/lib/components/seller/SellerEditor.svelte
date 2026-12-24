<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { createSearch } from '#lib/catalog/search.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { groupDigits, priceInput } from '#lib/seller/input.ts';
	import { glue, type SellerTexts } from '#lib/seller/texts.ts';
	import type { Cabinet, SellerItem } from '#lib/seller/types.ts';
	import type { Product } from '#lib/types.ts';
	import PhotoField from './PhotoField.svelte';
	import Switch from './Switch.svelte';

	/* Окно «Добавить товар»: найти в каталоге и поставить цену. Нет в каталоге — предложить.
	   Это же окно меняет цену уже добавленного товара */
	let {
		item,
		data,
		s,
		send,
		onClose
	}: { item: SellerItem | null; data: Cabinet; s: SellerTexts; send: (path: string, method: string, body: unknown, done: string) => Promise<string>; onClose: () => void } = $props();
	const i18n = useI18n();
	const catalog = useCatalog();

	type Picked = Pick<SellerItem, 'id' | 'title' | 'image' | 'low'>;
	const was = untrack(() => item);
	const start = untrack(() => data);
	let node = $state<HTMLDialogElement>();
	let step = $state<'find' | 'price' | 'suggest'>(was ? 'price' : 'find');
	let picked = $state.raw<Picked | null>(was);
	let price = $state(was?.price ?? 0);
	let inStock = $state(was?.inStock ?? true);
	let delivery = $state(was?.delivery ?? start.offers[0]?.delivery ?? false);
	let query = $state('');
	let error = $state('');
	let busy = $state(false);
	let removing = $state(false);
	let title = $state('');
	let section = $state(start.seller?.categories[0] ?? catalog.refs.categories[0].id);
	let photo = $state('');

	const mine = $derived(new Map(data.offers.map((o) => [o.id, o])));
	const search = $derived(createSearch(catalog.products, catalog.refs.categories));
	const found = $derived(
		query.trim()
			? search.search(query, i18n.lang).slice(0, 12)
			: catalog.products.filter((p) => data.seller?.categories.includes(p.cat) && !mine.has(p.id)).slice(0, 12)
	);
	const hint = $derived(!price || !picked ? '' : picked.low === null ? s.willOnly : price < picked.low ? s.willLow : price === picked.low ? s.willEqual : `${s.cheaper} ${groupDigits(picked.low)}`);

	onMount(() => node?.showModal());

	async function go(next: typeof step) {
		step = next;
		error = '';
		await tick();
		node?.scrollTo(0, 0);
		node?.querySelector<HTMLElement>('[data-first]')?.focus();
	}

	function pick(p: Product) {
		const own = mine.get(p.id);
		const others = p.offers.filter((o) => o.inStock && o.platform !== `seller-${data.seller?.id}`).map((o) => o.price);
		picked = own ?? { id: p.id, title: p.title, image: p.image, low: others.length ? Math.min(...others) : null };
		price = own?.price ?? 0;
		inStock = own?.inStock ?? true;
		void go('price');
	}

	async function run(path: string, method: string, body: unknown, done: string) {
		if (busy) return;
		busy = true;
		error = await send(path, method, body, done);
		busy = false;
		if (!error) node?.close();
	}

	function savePrice(e: SubmitEvent) {
		e.preventDefault();
		if (!price) error = s.error.price;
		else void run(`offers/${encodeURIComponent(picked!.id)}`, 'PUT', { price, in_stock: inStock, delivery }, s.saved);
	}

	function remove() {
		if (!removing) removing = true;
		else void run(`offers/${encodeURIComponent(picked!.id)}`, 'DELETE', undefined, s.removed);
	}

	function sendIdea(e: SubmitEvent) {
		e.preventDefault();
		error = title.trim().length < 3 ? s.error.title : !price ? s.error.price : !photo ? s.error.noPhoto : '';
		if (!error) void run('suggest', 'POST', { title, category_id: section, price, photo }, s.suggestSent);
	}
</script>

{#snippet priceField(label: string)}
	<label class="seller-field seller-price">
		<span>{label}</span>
		<span class="seller-price__box">
			<input type="text" inputmode="numeric" name="price" autocomplete="off" placeholder="0" data-first={step === 'price' || undefined} value={groupDigits(price)} oninput={(e) => { price = priceInput(e.currentTarget); error = ''; }} />
			<span>{s.sum}</span>
		</span>
	</label>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает dialog сам) -->
<dialog class="seller-dialog" aria-labelledby="seller-dialog-title" bind:this={node} onclose={onClose} onclick={(e) => e.target === node && node?.close()}>
	<div class="seller-dialog__in">
		<div class="seller-dialog__head">
			{#if step !== 'find' && !was}
				<button class="seller-dialog__icon" type="button" aria-label={s.other} title={s.other} onclick={() => { price = 0; void go('find'); }}><svg aria-hidden="true"><use href="#i-arrow-left" /></svg></button>
			{/if}
			<h2 id="seller-dialog-title">{step === 'suggest' ? s.suggest : mine.has(picked?.id ?? '') && step === 'price' ? s.editTitle : s.add}</h2>
			<button class="seller-dialog__icon seller-dialog__close" type="button" aria-label={s.close} title={s.close} onclick={() => node?.close()}><svg aria-hidden="true"><use href="#i-close" /></svg></button>
		</div>

		{#if step === 'find'}
			<label class="seller-search">
				<svg aria-hidden="true"><use href="#i-search" /></svg>
				<input type="search" data-first placeholder={s.search} aria-label={s.search} bind:value={query} />
			</label>
			<p class="seller-dialog__label" aria-live="polite">{found.length ? (query.trim() ? s.found : s.popular) : s.nothing}</p>
			<ul class="seller-found">
				{#each found as p (p.id)}
					<li>
						<button type="button" onclick={() => pick(p)}>
							<img src={p.image} srcset={photoSet(p.image)} sizes="56px" alt="" width="56" height="56" loading="lazy" />
							<span><b>{glue(i18n.tr(p.title))}</b><span>{mine.has(p.id) ? s.mine : p.minPrice ? `${s.siteFrom} ${groupDigits(p.minPrice)} ${s.sum}` : s.siteNone}</span></span>
							<svg aria-hidden="true"><use href="#i-chevron-right" /></svg>
						</button>
					</li>
				{/each}
			</ul>
			<div class="seller-missing">
				<b>{s.missing}</b>
				<p>{s.missingText}</p>
				<button class="btn btn--ghost" type="button" onclick={() => { title = query.trim(); void go('suggest'); }}>{s.suggest}</button>
			</div>
		{:else if step === 'price' && picked}
			<form class="seller-form" novalidate onsubmit={savePrice}>
				<div class="seller-picked">
					<img src={picked.image} srcset={photoSet(picked.image)} sizes="72px" alt="" width="72" height="72" />
					<span><b>{glue(i18n.tr(picked.title))}</b><span>{picked.low === null ? s.siteNone : `${mine.has(picked.id) ? s.col.low : s.siteFrom} ${groupDigits(picked.low)} ${s.sum}`}</span></span>
				</div>
				{@render priceField(s.price)}
				<p class={['seller-hint', price > 0 && (picked.low === null || price <= picked.low) && 'is-good']} aria-live="polite">{hint}</p>
				<div class="seller-line"><span>{s.stock}</span><Switch on={inStock} label={s.stock} onToggle={() => (inStock = !inStock)} /></div>
				<div class="seller-line"><span>{s.delivery}</span><Switch on={delivery} label={s.delivery} onToggle={() => (delivery = !delivery)} /></div>
				<p class="seller-error" role="alert" hidden={!error}>{error}</p>
				<button class="btn btn--primary" type="submit" disabled={busy}>{mine.has(picked.id) ? s.update : s.save}</button>
				{#if mine.has(picked.id)}<button class={['seller-remove', removing && 'is-armed']} type="button" disabled={busy} onclick={remove}>{removing ? s.removeAsk : s.remove}</button>{/if}
			</form>
		{:else}
			<form class="seller-form" novalidate onsubmit={sendIdea}>
				<p class="seller__sub">{s.missingText}</p>
				<label class="seller-field"><span>{s.suggestTitle}</span><input type="text" name="title" data-first placeholder={s.suggestPh} maxlength="120" bind:value={title} /></label>
				<label class="seller-field">
					<span>{s.section}</span>
					<span class="seller-select">
						<select name="section" bind:value={section}>{#each catalog.refs.categories as c (c.id)}<option value={c.id}>{i18n.tr(c.label)}</option>{/each}</select>
						<svg aria-hidden="true"><use href="#i-chevron-down" /></svg>
					</span>
				</label>
				{@render priceField(s.price)}
				<PhotoField {s} label={s.suggestPhoto} bind:photo onError={(text) => (error = text)} />
				<p class="seller-error" role="alert" hidden={!error}>{error}</p>
				<button class="btn btn--primary" type="submit" disabled={busy}>{busy ? s.sending : s.suggestSend}</button>
			</form>
		{/if}
	</div>
</dialog>
