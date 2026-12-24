<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { PARTNERS, partnerCount, type Partner } from '#lib/catalog/home.ts';
	import { shopIcon, wordmark } from '#lib/catalog/logos.ts';
	import { MORE_BRANDS } from '#lib/home/partners.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';

	const i18n = useI18n();
	const { t, plural } = i18n;
	const catalog = useCatalog();
	const home = $derived(`/${i18n.lang}`);

	/* Компания, чьих товаров сейчас нет, не показывается: нажатие привело бы в пустой список */
	const known = $derived(PARTNERS.map((p) => ({ ...p, count: partnerCount(catalog.products, p) })).filter((p) => p.count > 0));
	// Где выбор больше, тот и раньше: полоски идут лесенкой
	const shops = $derived(known.filter((p) => p.kind === 'market').sort((a, b) => b.count - a.count));
	const brands = $derived(known.filter((p) => p.kind === 'brand'));
	const allBrands = $derived(new Set(catalog.products.map((p) => p.brand)).size);
</script>

{#snippet sign(p: Partner)}
	<span class="where-sign">
		{#if p.sign === 'word'}
			<img class="where-sign__word" src={wordmark(p.id)} alt={p.name} width="122" height="42" loading="lazy" />
		{:else}
			{#if p.sign === 'icon'}<img class="where-sign__icon" src={shopIcon(p.id)} alt="" width="30" height="30" loading="lazy" />{/if}
			<span class="where-sign__name">{p.name}</span>
		{/if}
	</span>
{/snippet}

<!-- Магазины и бренды. Плитка магазина включает тот же фильтр, что и панель над лентами,
     плитка бренда ведёт в поиск -->
<section class="partners" id="partners" aria-labelledby="partners-title">
	<div class="page">
		<div class="partners__head">
			<h2 class="partners__title" id="partners-title">{t('partners.title')}</h2>
			<p class="partners__sub">{t('partners.sub')}</p>
		</div>
		<div class="where" id="partners-groups">
			<div class="where__panel where__panel--shops">
				<h3 class="where__name">{t('partners.markets')} <span>{shops.length}</span></h3>
				<ul class="where__grid">
					{#each shops as p (p.id)}
						<li>
							<a class="where-tile" href="{home}#controls-bar" data-shop={p.id} onclick={() => filters.setPlatform(p.id)}>
								{@render sign(p)}
								<span class="where-tile__count"><b>{p.count}</b> {plural('count', p.count)}</span>
								<!-- Какую часть каталога продаёт магазин -->
								<span class="where-tile__bar" style="--share:{(p.count / catalog.products.length) * 100}%"></span>
							</a>
						</li>
					{/each}
				</ul>
			</div>
			<div class="where__panel where__panel--brands">
				<h3 class="where__name">{t('partners.brands')} <span>{allBrands}</span></h3>
				<ul class="where__grid">
					{#each brands as p (p.id)}
						<li><a class="where-tile" href="{home}/search?q={encodeURIComponent(p.name)}">{@render sign(p)}</a></li>
					{/each}
				</ul>
				{#if allBrands > brands.length}<p class="where__more">{MORE_BRANDS[i18n.lang].replace('{n}', String(allBrands - brands.length))}</p>{/if}
			</div>
		</div>
	</div>
</section>
