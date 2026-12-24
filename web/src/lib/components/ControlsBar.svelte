<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { SORT_KEYS, type SortKey } from '#lib/catalog/view.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';

	const { t } = useI18n();
	const catalog = useCatalog();
</script>

<!-- Панель сортировки и быстрых фильтров -->
<div class="controls-bar" id="controls-bar">
	<div class="controls-bar__sort">
		<label class="controls-bar__label" for="sort-select">{t('sort.label')}</label>
		<div class="select-wrap">
			<select class="select" id="sort-select" value={filters.sort} onchange={(e) => filters.setSort(e.currentTarget.value as SortKey)}>
				{#each SORT_KEYS as key (key)}
					<!-- «Макс. скидка» считается по разбросу цен, а он гостю закрыт -->
					<option value={key} disabled={key === 'savingsDesc' && !catalog.unlocked}>{t(`sort.${key}`)}</option>
				{/each}
			</select>
			<svg class="select-arrow" aria-hidden="true"><use href="#i-chevron-down" /></svg>
		</div>
	</div>

	<div class="controls-bar__filters">
		<button class={['filter-pill', filters.inStockOnly && 'is-active']} type="button" id="filter-stock" aria-pressed={filters.inStockOnly} onclick={() => filters.toggleStock()}>
			<svg class="filter-pill__icon" aria-hidden="true"><use href="#i-check" /></svg>
			<span>{t('filter.inStock')}</span>
		</button>
		<div class="platform-chips" id="platform-chips">
			{#each catalog.refs.platforms.filter((p) => !p.kind) as p (p.id)}
				<button class={['platform-chip', filters.platform === p.id && 'is-active']} type="button" data-platform-filter={p.id} onclick={() => filters.togglePlatform(p.id)}>
					{p.name}
				</button>
			{/each}
		</div>
	</div>
</div>
