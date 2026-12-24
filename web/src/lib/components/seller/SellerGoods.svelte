<script lang="ts">
	import { productPath } from '#lib/catalog/address.ts';
	import { createSearch } from '#lib/catalog/search.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { groupDigits } from '#lib/seller/input.ts';
	import { shopPath } from '#lib/seller/shop.ts';
	import { form, glue, type SellerTexts } from '#lib/seller/texts.ts';
	import type { Cabinet, SellerItem } from '#lib/seller/types.ts';
	import { ago, daysAgo } from '#lib/seller/when.ts';
	import type { Product } from '#lib/types.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import Switch from './Switch.svelte';

	/* Свои цены. Неделю не подтверждал — цена скрыта: сверху просьба подтвердить одним нажатием */
	let {
		data,
		s,
		send,
		onEdit
	}: { data: Cabinet; s: SellerTexts; send: (path: string, method: string, body: unknown, done: string) => Promise<string>; onEdit: (item: SellerItem | 'new') => void } = $props();
	const i18n = useI18n();
	const catalog = useCatalog();

	let query = $state('');
	let busy = $state('');
	const search = $derived(createSearch(data.offers as unknown as Product[], catalog.refs.categories));
	const shown = $derived(data.offers.filter((o) => search.match(o as unknown as Product, query)));
	const hidden = $derived(data.offers.filter((o) => !o.daysLeft));
	const due = $derived(data.offers.filter((o) => o.daysLeft && o.daysLeft <= data.dueDays));
	// Через сколько дней скроется самая старая: 0 — сегодня, 1 — завтра
	const soon = $derived(Math.min(2, Math.max(0, 7 - Math.max(0, ...due.map((o) => daysAgo(o.updated))))));
	const waiting = $derived(data.suggestions.filter((g) => g.status !== 'approved'));

	const note = (o: SellerItem) =>
		!o.daysLeft ? s.isHidden : o.low === null ? s.only : o.price < o.low ? s.lowestLong : o.price > o.low ? `${s.cheaper} ${groupDigits(o.low).replaceAll(' ', '\u00a0')}` : s.equal;

	async function act(key: string, path: string, method: string, body: unknown, done: string) {
		if (busy) return;
		busy = key;
		const error = await send(path, method, body, done);
		busy = '';
		if (error) toast(error, { error: error !== s.error.viewOnly });
	}
	const toggle = (o: SellerItem) =>
		act(o.id, `offers/${encodeURIComponent(o.id)}`, 'PUT', { price: o.price, in_stock: !o.inStock, delivery: o.delivery }, s.saved);
</script>

{#snippet remind(icon: string, title: string, text: string)}
	<div class="seller-remind">
		<svg aria-hidden="true"><use href="#i-{icon}" /></svg>
		<p><b>{title}</b><span>{text}</span></p>
		<button class="btn btn--primary" type="button" disabled={busy === 'confirm'} onclick={() => act('confirm', 'confirm', 'POST', {}, s.sameDone)}>{s.same}</button>
	</div>
{/snippet}

{#if hidden.length}
	{@render remind('eye-off', form(s.hidden, hidden.length, i18n.lang), s.hiddenText)}
{:else if due.length}
	{@render remind('bell', form(s.due, due.length, i18n.lang), s.dueText[soon])}
{/if}

{#if !data.offers.length}
	<div class="seller-notice seller-notice--in">
		<h2>{s.emptyTitle}</h2>
		<p>{s.emptyText}</p>
		<button class="btn btn--primary" type="button" onclick={() => onEdit('new')}>{s.add}</button>
	</div>
{:else}
	<div class={['seller-tools', data.offers.length > 8 && 'is-long']}>
		<label class="seller-search">
			<svg aria-hidden="true"><use href="#i-search" /></svg>
			<input type="search" placeholder={s.find} aria-label={s.find} bind:value={query} />
		</label>
		{#if data.seller}<a class="btn btn--ghost" href={shopPath(data.seller, i18n.lang)}>{s.view}</a>{/if}
		<button class="btn btn--primary seller-tools__add" type="button" onclick={() => onEdit('new')}>
			<svg class="seller-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>{s.add}
		</button>
	</div>

	<table class="goods">
		<thead>
			<tr>
				<th scope="col" colspan="2">{s.col.product}</th>
				<th scope="col">{s.col.price}</th>
				<th scope="col" class="num">{s.col.low}</th>
				<th scope="col">{s.col.stock}</th>
				<th scope="col" class="num goods__more">{s.col.views}</th>
				<th scope="col" class="num goods__more">{s.col.contacts}</th>
				<th scope="col">{s.col.updated}</th>
				<th scope="col"><span class="visually-hidden">{s.edit}</span></th>
			</tr>
		</thead>
		<tbody>
			{#each shown as o (o.id)}
				{@const low = Boolean(o.daysLeft) && o.low !== null && o.price < o.low}
				<tr class={['good', !o.daysLeft && 'is-hidden']}>
					<td class="good__photo"><img src={o.image} srcset={photoSet(o.image)} sizes="60px" alt="" width="48" height="48" loading="lazy" /></td>
					<td class="good__name"><a href={productPath(o, i18n.lang)}>{glue(i18n.tr(o.title))}</a></td>
					<td class="good__price">
						<button type="button" aria-label="{s.edit}: {i18n.tr(o.title)}" onclick={() => onEdit(o)}>
							<b>{groupDigits(o.price)}<span class="good__sum">&nbsp;{s.sum}</span></b>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 1-4.5L16 4.5l3.5 3.5-11 11zM13.5 7l3.5 3.5" /></svg>
						</button>
						<span class={['good__note', low && 'is-low', !o.daysLeft && 'is-off']}>{note(o)}</span>
						{#if low}<span class="good__tag">{s.lowest}</span>{:else if !o.daysLeft}<span class="good__tag is-off">{s.isHidden}</span>{/if}
					</td>
					<td class="good__wide num">{o.low === null ? '—' : groupDigits(o.low)}</td>
					<td class="good__stock">
						<Switch on={o.inStock} label="{s.col.stock}: {i18n.tr(o.title)}" disabled={busy === o.id} onToggle={() => toggle(o)} />
						<span aria-hidden="true">{o.inStock ? s.inStock : s.noStock}</span>
					</td>
					<td class="good__wide goods__more num">{o.views}</td>
					<td class="good__wide goods__more num">{o.contacts}</td>
					<td class="good__wide">{ago(o.updated, i18n.lang)}</td>
					<td class="good__wide good__edit"><button class="btn btn--ghost" type="button" onclick={() => onEdit(o)}>{s.edit}</button></td>
				</tr>
			{:else}
				<tr><td class="goods__none" colspan="9">{s.nothing}</td></tr>
			{/each}
		</tbody>
	</table>
{/if}

{#if waiting.length}
	<h2 class="seller__h2">{s.waiting}</h2>
	<ul class="seller-waiting">
		{#each waiting as g (g.id)}
			<li>
				{#if g.photo}<img src={g.photo} alt="" width="48" height="48" loading="lazy" />{/if}
				<span><b>{g.title}</b><span>{groupDigits(g.price)} {s.sum}</span></span>
				<span class={['good__tag', g.status === 'rejected' && 'is-off']}>{g.status === 'rejected' ? s.declined : s.waitingState}</span>
				{#if g.note}<p>{s.reason} {g.note}</p>{/if}
			</li>
		{/each}
	</ul>
{/if}
