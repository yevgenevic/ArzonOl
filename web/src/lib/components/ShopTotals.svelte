<script lang="ts">
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { shopRows, total, type Line } from '#lib/catalog/basket.ts';
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { shopIcon } from '#lib/catalog/logos.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { fill } from '#lib/seller/words.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import '#lib/styles/totals.css';

	/* Самая низкая сумма за список и сколько он стоит в одном магазине. У гостя цен магазинов
	   нет: он видит, где есть всё, и кнопку входа */
	/* all — подпись для гостя, когда в сумму вошёл не весь его список */
	let { lines, heading, all }: { lines: Line[]; heading: 'h2' | 'h4'; all?: string } = $props();

	const i18n = useI18n();
	const { tr, money } = i18n;
	const catalog = useCatalog();
	const x = $derived(basketTexts[i18n.lang]);

	const best = $derived(total(lines));
	const rows = $derived(shopRows(lines).slice(0, 6));
	const full = $derived(rows.filter((r) => !r.missing.length));
	const priced = $derived(rows.some((r) => r.sum !== null));
	const wanted = $derived(lines.filter((l) => l.sum !== null).length);
	const over = (sum: number) => (best ? (sum / best - 1) * 100 : 0);
	const top = $derived(Math.max(0, ...full.map((r) => over(r.sum ?? 0))));
	// «+0,4%», но «+16%»
	const percent = (n: number) => String(n < 1 ? Math.round(n * 10) / 10 : Math.round(n)).replace('.', i18n.lang === 'en' ? '.' : ',');
	const shopName = (id: string) => catalog.refs.platforms.find((p) => p.id === id)?.name ?? id;
</script>

{#snippet sign(platform: string)}
	{@const icon = shopIcon(platform)}
	{#if icon}<img src={icon} alt="" width="28" height="28" />{:else}<span class="totals__letter" aria-hidden="true">{firstGrapheme(shopName(platform)).toLocaleUpperCase()}</span>{/if}
{/snippet}

<div class="totals" aria-live="polite">
	<p class="totals__sum"><span>{x.total}</span><strong id="totals-sum">{money(best)}</strong><span>{x.totalSub}</span></p>

	{#if priced}
		<div class="totals__shops">
			<svelte:element this={heading}>{x.oneShop}</svelte:element>
			{#if !full.length}<p>{x.noShop}</p>{:else if top > 0}<p>{x.oneShopSub}</p>{/if}
			<ul>
				{#each rows as row, i (row.platform)}
					<li class={['totals__bar', i === 0 && full.length > 0 && 'is-best', row.missing.length > 0 && 'is-short']} data-shop={row.platform}>
						{@render sign(row.platform)}
						<span class="totals__shop">{shopName(row.platform)}</span>
						{#if row.missing.length}
							<span class="totals__lacks">{row.missing.length === 1 ? fill(x.lacks, { what: tr(row.missing[0].title) }) : fill(x.lacksMany, { n: row.missing.length, all: wanted })}</span>
						{:else}
							<span class="totals__track">
								<span class="totals__base" style="--p:{100 / (100 + top)}">{money(row.sum ?? 0)}</span>
								{#if over(row.sum ?? 0) > 0}
									<span class="totals__over" style="--p:{over(row.sum ?? 0) / (100 + top)}"></span>
									<span class="totals__pct">+{percent(over(row.sum ?? 0))}%</span>
								{/if}
							</span>
						{/if}
					</li>
				{/each}
			</ul>
		</div>
	{:else if full.length}
		<div class="totals__shops">
			<svelte:element this={heading}>{all ?? x.guest}</svelte:element>
			<ul class="totals__signs">
				{#each full as row (row.platform)}<li data-shop={row.platform}>{@render sign(row.platform)}<span>{shopName(row.platform)}</span></li>{/each}
			</ul>
			<button class="btn btn--primary" type="button" data-auth="register" onclick={(e) => dialogs.openAuth('register', e)}>{x.show}</button>
		</div>
	{:else}
		<p class="totals__none">{x.noShop}</p>
	{/if}
</div>
