<script lang="ts">
	import { chartDate } from '#lib/catalog/chart.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { form, glue, type SellerTexts } from '#lib/seller/texts.ts';
	import type { Cabinet } from '#lib/seller/types.ts';

	let { data, s }: { data: Cabinet; s: SellerTexts } = $props();
	const i18n = useI18n();

	const top = $derived(Math.max(1, ...data.days.map((d) => d.count)));
	const total = $derived(data.days.reduce((sum, d) => sum + d.count, 0));
	const goods = $derived([...data.offers].sort((a, b) => b.contacts - a.contacts || b.views - a.views));
	const day = (date: string) => chartDate(date, i18n.lang);
	const label = (d: Cabinet['days'][number]) => `${day(d.date)}: ${d.count} ${form(s.contacts, d.count, i18n.lang)}`;
	let near = $state<number | null>(null);
</script>

<div class="seller-stats">
	<section>
		<h2>{s.statsTitle}</h2>
		<p class="seller__sub">{total ? s.statsText : s.statsEmpty}</p>
		{#if total}
			<!-- Столбик на день. Число — под курсором или пальцем, для чтения с экрана — в подписи -->
			<p class="seller-bars__now" aria-hidden="true">{near === null ? `${total} ${form(s.contacts, total, i18n.lang)} ${s.month}` : label(data.days[near])}</p>
			<div class="seller-bars" role="img" aria-label={data.days.filter((d) => d.count).map(label).join('; ')} onpointerleave={() => (near = null)}>
				{#each data.days as d, i (d.date)}
					<!-- svelte-ignore a11y_no_static_element_interactions (число дня есть в подписи графика) -->
					<span class={[near === i && 'is-near']} onpointerenter={() => (near = i)} onpointerdown={() => (near = i)}><i style="height:{(d.count / top) * 100}%"></i></span>
				{/each}
			</div>
			<div class="seller-bars__axis" aria-hidden="true"><span>{day(data.days[0].date)}</span><span>{day(data.days[data.days.length - 1].date)}</span></div>
		{/if}
	</section>
	<section>
		<h2>{s.statsGoods}</h2>
		<p class="seller__sub">{s.monthNote}</p>
		<table class="seller-top">
			<thead><tr><th scope="col">{s.col.product}</th><th scope="col" class="num">{s.col.views}</th><th scope="col" class="num">{s.col.contacts}</th></tr></thead>
			<tbody>
				{#each goods as o (o.id)}<tr><th scope="row">{glue(i18n.tr(o.title))}</th><td class="num">{o.views}</td><td class="num">{o.contacts}</td></tr>{/each}
				{#if data.shopContacts}<tr><th scope="row">{s.fromShop}</th><td class="num">—</td><td class="num">{data.shopContacts}</td></tr>{/if}
			</tbody>
		</table>
	</section>
</div>
