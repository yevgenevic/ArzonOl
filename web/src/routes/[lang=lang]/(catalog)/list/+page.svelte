<script lang="ts">
	import { onMount } from 'svelte';
	import { productPath } from '#lib/catalog/address.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { toLine } from '#lib/catalog/basket.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestOffer, lowestPrice } from '#lib/catalog/prices.ts';
	import Amount from '#lib/components/Amount.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ListFile from '#lib/components/ListFile.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import ShopTotals from '#lib/components/ShopTotals.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createMatcher, type Fit } from '#lib/list/match.ts';
	import { listTexts } from '#lib/list/texts.ts';
	import { photoSet } from '#lib/photo.ts';
	import { fill, form, glue } from '#lib/seller/words.ts';
	import { shoppingList } from '#lib/state/list.svelte.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import '#lib/styles/track-total.css';
	import '#lib/styles/list.css';

	/* Поиск по списку из файла. Подбирает браузер по каталогу страницы: у гостя в нём только
	   самые низкие цены, цены магазинов появляются после входа */
	const i18n = useI18n();
	const { t, tr, money, formatPriceFrom } = i18n;
	const catalog = useCatalog();
	const x = $derived(listTexts[i18n.lang]);

	onMount(() => shoppingList.restore());

	const list = $derived(shoppingList.value);
	const problem = $derived(shoppingList.problem && x.problems[shoppingList.problem]);

	const match = $derived(createMatcher(catalog.products, catalog.refs.categories));
	/* Строка списка вместе с тем, что поправил человек */
	const rows = $derived(
		(list?.wishes ?? []).flatMap((wish, index) => {
			const found = match(wish);
			if (!found) return []; // название раздела, а не товар
			const choice = list?.choices[index] ?? {};
			const fit = found.options.find((o) => o.product.id === choice.id) ?? found.options[0];
			const amount = choice.amount ?? fit?.amount ?? 1;
			return [{ index, text: wish.text, status: found.status, options: found.options, fit, taken: choice.taken ?? found.status === 'exact', line: fit && toLine(fit.product, amount) }];
		})
	);
	type Row = (typeof rows)[number];
	const groups = $derived(
		(['exact', 'similar'] as const).map((status) => ({ status, title: x[status], sub: status === 'similar' ? x.similarSub : '', rows: rows.filter((r) => r.status === status) })).filter((g) => g.rows.length)
	);
	const lost = $derived(rows.filter((r) => r.status === 'none'));
	const count = $derived(rows.filter((r) => r.status === 'exact').length);
	const lines = $derived(rows.filter((r) => r.taken && r.line).map((r) => r.line));
	/* Пока вход проверяется, вошедший видел бы предложение войти */
	const known = $derived(!!session.user || session.ready);

	const cheapest = (product: Product) => {
		const offer = bestOffer(product);
		return offer && (catalog.refs.platforms.find((p) => p.id === offer.platform)?.name ?? offer.platform);
	};
	/* Количество пересчитано или его надо проверить; поправили руками — подсказка не нужна */
	const note = (row: Row, { need, pack, check }: Fit) => (!need || list?.choices[row.index]?.amount ? '' : glue(check ? fill(x.check, { need }) : fill(x.pack, { need, pack: pack ?? '' })));

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<Seo title="{t('list.title')} | ArzonOL" description={x.metaText} noindex />

{#snippet thumb(product: Product)}
	<span class="together__thumb"><img src={product.image} srcset={photoSet(product.image)} sizes="60px" alt="" loading="lazy" /></span>
{/snippet}

{#snippet item(row: Row, fit: Fit)}
	{@const name = glue(tr(fit.product.title))}
	{@const others = row.options.filter((o) => o !== fit)}
	{@const price = lowestPrice(fit.product)}
	<li data-product={fit.product.id} data-line={row.index} class={[!row.taken && 'is-off']}>
		{@render thumb(fit.product)}
		<div class="wish__about">
			<small class="wish__line">{fill(x.line, { text: row.text })}</small>
			<a class="together__name" href={productPath(fit.product, i18n.lang)} onclick={(e) => open(fit.product, e)}>{name}</a>
			{#if row.status === 'similar'}
				<small class="wish__miss">{fit.missing.length ? fill(x.missing, { what: fit.missing.join(', ') }) : x.maybe}</small>
			{/if}
			{#if row.taken && cheapest(fit.product)}<small class="together__where">{fill(basketTexts[i18n.lang].cheapest, { shop: cheapest(fit.product) ?? '' })}</small>{/if}
			{#if row.taken && row.line.sum !== null && note(row, fit)}<small class={['wish__note', fit.check && 'is-check']}>{note(row, fit)}</small>{/if}
			{#if others.length}
				<details class="wish__more">
					<summary>{fill(x.more, { n: others.length })}<Icon name="chevron-down" /></summary>
					<ul>
						{#each others as { product } (product.id)}
							{@const other = lowestPrice(product)}
							<li>
								<span>{glue(tr(product.title))}<small>{other === null ? t('sheet.outOfStock') : formatPriceFrom(other)}</small></span>
								<button type="button" aria-label="{x.choose}: {tr(product.title)}" onclick={() => shoppingList.choose(row.index, { id: product.id, amount: undefined })}>{x.choose}</button>
							</li>
						{/each}
					</ul>
				</details>
			{/if}
		</div>
		{#if row.taken}<button class="wish__remove" type="button" aria-label="{x.remove}: {name}" title={x.remove} onclick={() => shoppingList.choose(row.index, { taken: false })}><Icon name="close" /></button>{/if}
		<div class="together__row">
			{#if !row.taken}
				<span class="together__sum is-out">{price === null ? t('sheet.outOfStock') : formatPriceFrom(price)}</span>
				<button class="wish__take" type="button" aria-label="{x.take}: {name}" onclick={() => shoppingList.choose(row.index, { taken: true })}>{x.take}</button>
			{:else}
				{#if row.line.sum === null}
					<span class="together__sum is-out">{t('sheet.outOfStock')}</span>
				{:else}
					<Amount {name} amount={row.line.amount} onAmount={(n) => shoppingList.choose(row.index, { amount: n })} />
					<b class="together__sum">{money(row.line.sum)}</b>
				{/if}
			{/if}
		</div>
	</li>
{/snippet}

{#snippet sample()}
	<a class="btn btn--ghost" href="/samples/{x.sampleFile}" download>{x.sample}</a>
{/snippet}

<section class="wish" id="list" aria-labelledby="list-title">
	<div class="section__head">
		<h2 class="section__title" id="list-title">{t('list.title')}</h2>
		{#if list}
			<button class="section__reset" type="button" id="list-clear" onclick={() => shoppingList.clear()}><Icon name="close" /><span>{x.clear}</span></button>
		{/if}
	</div>

	<div aria-live="polite">
		{#if shoppingList.busy}<p class="wish__busy">{x.reading}</p>{/if}
		{#if problem}
			<div class="wish__problem" id="list-problem">
				<b>{problem.title}</b>
				<p>{problem.text}</p>
			</div>
		{/if}
	</div>

	{#if list && rows.length}
		<div class="wish__file">
			<div>
				<b id="list-count">{form(x.found, count, i18n.lang).replace('{all}', String(rows.length))}</b>
				<!-- Чего не хватает, видно сразу: сами строки лежат в конце списка -->
				{#each [{ id: 'similar', text: x.similarShort, n: rows.length - count - lost.length }, { id: 'none', text: x.none, n: lost.length }] as { id, text, n } (id)}
					{#if n}<a href="#list-{id}">{text}: {n}</a>{/if}
				{/each}
				<span>{list.name}</span>
			</div>
			<ListFile class="btn btn--ghost">{x.other}</ListFile>
		</div>
		{#if list.total > list.wishes.length}<p class="wish__cut">{fill(x.cut, { all: list.total, n: list.wishes.length })}</p>{/if}

		<div class={['together wish__grid', !lines.length && 'is-single']}>
			{#if lines.length && known}<ShopTotals {lines} heading="h4" all={lines.length === rows.length ? undefined : x.available} />{/if}
			<div class="wish__list">
				{#each groups as group (group.status)}
					<h3 id="list-{group.status}">{group.title}</h3>
					{#if group.sub}<p>{group.sub}</p>{/if}
					<ul class="wish__rows" aria-labelledby="list-{group.status}">
						{#each group.rows as row (row.index)}{@render item(row, row.fit)}{/each}
					</ul>
				{/each}
				{#if lost.length}
					<h3 id="list-none">{x.none}</h3>
					<p>{x.noneSub}</p>
					<ul class="wish__lost" aria-labelledby="list-none">
						{#each lost as row (row.index)}<li>{row.text}</li>{/each}
					</ul>
				{/if}
			</div>
		</div>
	{:else}
		<div class="wish__start">
			<div>
				<p>{x.intro}</p>
				<p>{x.rule}</p>
				<div class="wish__actions">
					<ListFile class="btn btn--primary"><Icon name="upload" />{x.pick}</ListFile>
					{@render sample()}
				</div>
				<p class="wish__privacy">{x.privacy}</p>
			</div>
			<table class="wish__example">
				<thead><tr><th scope="col">{x.example.name}</th><th scope="col">{x.example.amount}</th></tr></thead>
				<tbody>{#each x.example.rows as [name, amount] (name)}<tr><td>{name}</td><td>{amount}</td></tr>{/each}</tbody>
			</table>
		</div>
	{/if}
</section>
