<script lang="ts">
	import { productPath } from '#lib/catalog/address.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { shopIcon } from '#lib/catalog/logos.ts';
	import { lowestPrice, savings } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product, Showcase } from '#lib/types.ts';

	/* Один товар и его цены в магазинах полосками. Гостю сервер отдаёт только
	   проценты; суммы магазинов появляются из открытого каталога после входа */
	let { showcase }: { showcase: Showcase } = $props();

	const i18n = useI18n();
	const { t, tr, fill, money, formatPriceFrom } = i18n;
	const catalog = useCatalog();
	const find = (id: string) => catalog.products.find((p) => p.id === id);

	const main = $derived.by(() => {
		const product = showcase.featured && find(showcase.featured.id);
		if (!showcase.featured || !product || lowestPrice(product) === null) return null;
		const top = Math.max(...showcase.featured.offers.map((o) => o.over));
		const rows = showcase.featured.offers.map((o, i) => ({
			...o,
			best: i === 0,
			shop: catalog.refs.platforms.find((p) => p.id === o.platform)?.name ?? o.platform,
			icon: shopIcon(o.platform),
			price: i === 0 ? lowestPrice(product) : (product.offers.find((x) => x.platform === o.platform && x.inStock)?.price ?? null)
		}));
		return { product, top, rows };
	});
	const more = $derived(
		showcase.more.flatMap(({ id, over }) => {
			const product = find(id);
			const price = product && lowestPrice(product);
			return product && price ? [{ product, over, price }] : [];
		})
	);

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

{#if main}
	{@const { product, top, rows } = main}
	<section class="gap" id="price-gap" aria-labelledby="price-gap-title">
		<h2 class="section__title" id="price-gap-title">{t('gap.title')}</h2>
		<p class="home-sub">{t('gap.sub')}</p>
		<div class="gap__grid">
			<div class="gap__main">
				<div class="gap__photo"><img src={product.image} srcset={photoSet(product.image)} sizes="(max-width: 1023px) 186px, 320px" alt="" loading="lazy" /></div>
				<div class="gap__body">
					<span class="gap__brand">{product.brand}</span>
					<h3 class="gap__name"><a href={productPath(product, i18n.lang)} onclick={(e) => open(product, e)}>{tr(product.title)}</a></h3>
					<!-- Полоска начинается от нуля: красная часть — ровно то, что переплачивают -->
					<ul class="gap__bars">
						{#each rows as row (row.platform)}
							<li class={['gap__bar', row.best && 'is-best']}>
								{#if row.icon}<img src={row.icon} alt="" width="28" height="28" />{:else}<span></span>{/if}
								<span class="gap__shop">{row.shop}</span>
								<span class="gap__track">
									<span class="gap__base" style="--p:{100 / (100 + top)}">{row.price === null ? '' : money(row.price)}</span>
									{#if row.over > 0}
										<span class="gap__over" style="--p:{row.over / (100 + top)}"></span>
										<span class="gap__pct"><span aria-hidden="true">+{row.over}%</span><span class="visually-hidden">{fill('gap.more', { n: row.over })}</span></span>
									{/if}
								</span>
							</li>
						{/each}
					</ul>
					<div class="gap__foot">
						<p class="gap__sum">
							<b>{fill('gap.upTo', { n: top })}</b>
							<span>{catalog.unlocked ? fill('gap.memberNote', { sum: money(savings(product).amount) }) : t('gap.guestNote')}</span>
						</p>
						{#if catalog.unlocked}
							<button class="btn btn--primary" type="button" onclick={(e) => open(product, e)}>{t('gap.open')}</button>
						{:else}
							<button class="btn btn--primary" type="button" data-auth="register" onclick={(e) => dialogs.openAuth('register', e)}>{t('gap.show')}</button>
						{/if}
					</div>
				</div>
			</div>
			<ul class="gap__more">
				{#each more as item (item.product.id)}
					<li>
						<a class="gap__row" href={productPath(item.product, i18n.lang)} onclick={(e) => open(item.product, e)}>
							<span class="gap__thumb"><img src={item.product.image} srcset={photoSet(item.product.image)} sizes="92px" alt="" loading="lazy" /></span>
							<span class="gap__info">
								<b>{tr(item.product.title)}</b>
								<span>{formatPriceFrom(item.price)}</span>
								<em>{fill('gap.upTo', { n: item.over })}</em>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</section>
{/if}
