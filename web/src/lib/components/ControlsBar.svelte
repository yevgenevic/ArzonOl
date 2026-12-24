<script lang="ts">
	import { tick } from 'svelte';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { SORT_KEYS, type SortKey } from '#lib/catalog/view.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';

	const { t } = useI18n();
	const catalog = useCatalog();
	const shops = $derived(catalog.refs.platforms.filter((p) => !p.kind));
	const shop = $derived(shops.find((p) => p.id === filters.platform));

	/* Название магазина длиннее слова «Магазины»: подвигаем строку, чтобы оно было видно целиком */
	async function pick(e: Event & { currentTarget: HTMLSelectElement }) {
		const { currentTarget } = e;
		filters.setPlatform(currentTarget.value || null);
		await tick();
		currentTarget.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}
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
			<span class="select-now" aria-hidden="true">{t(`sort.${filters.sort}`)}</span>
			<svg class="select-arrow" aria-hidden="true"><use href="#i-chevron-down" /></svg>
		</div>
	</div>

	<div class="controls-bar__filters">
		<button class={['filter-pill', filters.inStockOnly && 'is-active']} type="button" id="filter-stock" aria-pressed={filters.inStockOnly} onclick={() => filters.toggleStock()}>
			<svg class="filter-pill__icon" aria-hidden="true"><use href="#i-check" /></svg>
			<span class="filter-pill__full">{t('filter.inStock')}</span>
			<span class="filter-pill__short">{t('sheet.inStock')}</span>
		</button>
		<!-- Телефон: магазины одним списком вместо ряда кнопок. select лежит прозрачным поверх
		     подписи: шрифт мельче 16px у самого поля заставил бы iPhone увеличить страницу -->
		<div class={['select-wrap', 'controls-bar__shops', shop && 'is-active']}>
			<select class="select" id="shop-select" aria-label={t('filter.shops')} value={filters.platform ?? ''} onchange={pick}>
				<option value="">{t('filter.allShops')}</option>
				{#each shops as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
			</select>
			<span class="select-now" aria-hidden="true">{shop?.name ?? t('filter.shops')}</span>
			<svg class="select-arrow" aria-hidden="true"><use href="#i-chevron-down" /></svg>
		</div>
		<div class="platform-chips" id="platform-chips">
			{#each shops as p (p.id)}
				<button class={['platform-chip', filters.platform === p.id && 'is-active']} type="button" data-platform-filter={p.id} onclick={() => filters.togglePlatform(p.id)}>
					{p.name}
				</button>
			{/each}
		</div>
	</div>
</div>
