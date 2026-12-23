<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { PARTNERS, partnerCount, type Partner } from '#lib/catalog/home.ts';
	import { shopIcon, wordmark } from '#lib/catalog/logos.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const { t, plural } = useI18n();
	const catalog = useCatalog();
	const groups = [
		{ label: 'partners.markets', items: PARTNERS.filter((p) => p.kind === 'market') },
		{ label: 'partners.brands', items: PARTNERS.filter((p) => p.kind === 'brand') }
	];

	/* Картинки за краем ленты браузер считает далёкими и начал бы грузить уже на
	   виду. Поэтому, как только блок близко, грузим все сразу */
	let near = $state(false);
	function approach(node: HTMLElement) {
		const seen = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			near = true;
			seen.disconnect();
		}, { rootMargin: '600px' });
		seen.observe(node);
		return () => seen.disconnect();
	}
</script>

{#snippet signs(items: Partner[], copy = false)}
	<ul class="partners__chips" aria-hidden={copy || undefined}>
		{#each items as p (p.id)}
			{@const count = partnerCount(catalog.products, p)}
			<li class={['brand-chip', count > 0 && 'has-count']}>
				<span class="brand-chip__sign">
					{#if p.sign === 'word'}
						<img class="brand-chip__word" src={wordmark(p.id)} alt={p.name} width="122" height="42" loading={near ? 'eager' : 'lazy'} />
					{:else}
						{#if p.sign === 'icon'}<img class="brand-chip__icon" src={shopIcon(p.id)} alt="" width="30" height="30" loading={near ? 'eager' : 'lazy'} />{/if}
						<span class="brand-chip__name">{p.name}</span>
					{/if}
				</span>
				{#if count > 0}<span class="brand-chip__count"><b>{count}</b> {plural('count', count)}</span>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<!-- Маркетплейсы и бренды: две бегущие ленты вывесок. Под курсором лента стоит, а
     вывеска сменяется числом товаров компании в каталоге -->
<section class="partners" id="partners" aria-labelledby="partners-title" {@attach approach}>
	<div class="page">
		<div class="partners__head">
			<h2 class="partners__title" id="partners-title">{t('partners.title')}</h2>
			<p class="partners__sub">{t('partners.sub')}</p>
		</div>
		<div class="partners__groups" id="partners-groups">
			{#each groups as group (group.label)}
				<div class="partners__group">
					<h3 class="partners__group-title">{t(group.label)}<span class="partners__group-count">{group.items.length}</span></h3>
					<div class="partners__strip">
						<!-- Второй такой же список замыкает ленту в кольцо -->
						<div class="partners__track" style="--n:{group.items.length}">
							{@render signs(group.items)}
							{@render signs(group.items, true)}
						</div>
					</div>
				</div>
			{/each}
		</div>
	</div>
</section>
