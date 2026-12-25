<script lang="ts">
	import { Builder } from '#lib/builder/builder.svelte.ts';
	import { NUMBER } from '#lib/builder/layout.ts';
	import { projectQuery, start } from '#lib/builder/plan.ts';
	import { builderTexts } from '#lib/builder/texts.ts';
	import { packOf, type ThingId } from '#lib/builder/things.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { fill } from '#lib/seller/words.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import Kinds from './Kinds.svelte';
	import Range from './Range.svelte';
	import Stage from './Stage.svelte';

	/* Конструктор на главной: объект, размер, комната и сумма. Размеры, отделка, список и
	   магазины — на своей странице, ссылка ведёт на эту же комнату */
	const i18n = useI18n();
	const { money } = i18n;
	const catalog = useCatalog();
	const x = $derived(builderTexts[i18n.lang]);
	const words = $derived(basketTexts[i18n.lang]);
	const builder = new Builder(start('flat'), () => catalog.products);
	const range = $derived(NUMBER[builder.project.kind]);

	const SHOWN = 5;
	const things = $derived(builder.lines.filter((l) => !l.finish));
	const rest = $derived(builder.lines.filter((l) => l.finish || things.indexOf(l) >= SHOWN));
	const restSum = $derived(rest.reduce((sum, l) => sum + (l.sum ?? 0), 0));
</script>

<section class="kit" id="kit" aria-labelledby="kit-title">
	<div class="kit__form">
		<h2 class="section__title" id="kit-title">{x.title}</h2>
		<p class="home-sub">{x.sub}</p>
		<Kinds {builder} />
		{#if range}<Range id="number" label={x.number[builder.project.kind] ?? ''} value={builder.project.n} min={range.min} max={range.max} step={range.step} onchange={(n) => builder.number(n)} />{/if}
		<ul class="kit__items">
			{#each things.slice(0, SHOWN) as { id, count, sum } (id)}
				<li>
					<button class={['kit__item', (builder.selected === id || builder.hovered === id) && 'is-on']} type="button" data-kit-item={id} onpointerenter={() => (builder.hovered = id as ThingId)} onpointerleave={() => (builder.hovered = null)} onclick={() => (builder.selected = builder.selected === id ? null : (id as ThingId))}>
						<span>{x.names[id as ThingId]}</span><span>{fill(x.piece, { n: count * packOf(id as ThingId) })}</span><b>{money(sum ?? 0)}</b>
					</button>
				</li>
			{/each}
			{#if restSum}<li class="kit__rest"><span>{x.rest}</span><b>{money(restSum)}</b></li>{/if}
		</ul>
		<p class="kit__sum" aria-live="polite"><span>{words.total}</span><strong id="kit-total">{money(builder.sum)}</strong></p>
		<a class="btn btn--primary kit__open" href="/{i18n.lang}/constructor?{projectQuery(builder.project)}">{x.open}</a>
	</div>
	<div class="kit__stage"><Stage {builder} gentle /></div>
</section>
