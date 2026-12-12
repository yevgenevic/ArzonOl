<script lang="ts">
	import { firstGrapheme, inkOn } from '#lib/catalog/card.ts';
	import { PARTNERS } from '#lib/catalog/home.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const { t } = useI18n();
	const groups = [
		{ label: 'partners.markets', items: PARTNERS.filter((p) => p.kind === 'market') },
		{ label: 'partners.brands', items: PARTNERS.filter((p) => p.kind === 'brand') }
	];
</script>

<!-- Маркетплейсы и бренды: светлая полоса во всю ширину -->
<section class="partners" id="partners" aria-labelledby="partners-title">
	<div class="page">
		<div class="partners__head">
			<h2 class="partners__title" id="partners-title">{t('partners.title')}</h2>
			<p class="partners__sub">{t('partners.sub')}</p>
		</div>
		<div class="partners__groups" id="partners-groups">
			{#each groups as group (group.label)}
				<div class="partners__group">
					<h3 class="partners__group-title">{t(group.label)}<span class="partners__group-count">{group.items.length}</span></h3>
					<ul class="partners__chips">
						{#each group.items as p (p.id)}
							<li class="brand-chip">
								<span class="brand-chip__mark" style="background:{p.color};color:{inkOn(p.color)}" aria-hidden="true">{firstGrapheme(p.name)}</span>
								<span class="brand-chip__name">{p.name}</span>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</div>
</section>
