<script lang="ts">
	import { cachedAi } from '#lib/ai/cache.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import type { Product } from '#lib/types.ts';

	/* ИИ-разбор товара — toggleSheetAi, loadAiPriceAdvisor и loadAiReviewsSummary
	   старой витрины. Свёрнут при каждом открытии и грузится только по клику:
	   иначе лимит запросов кончался после десятка просмотров. Советник по цене —
	   только вошедшим. Ответ модели выводится как текст */
	let { product }: { product: Product } = $props();

	const i18n = useI18n();
	const { t, money } = i18n;
	const catalog = useCatalog();

	type Advisor = { status?: string; badge?: string; advice?: string; target_price?: number | string | null; error?: string };
	type Reviews = { rating?: number | string | null; pros?: string[]; cons?: string[]; verdict?: string; error?: string };
	type Load<T> = { state: 'loading' } | { state: 'done'; data: T } | { state: 'none' };

	let expanded = $state(false);
	let advisor = $state.raw<Load<Advisor>>({ state: 'none' });
	let reviews = $state.raw<Load<Reviews>>({ state: 'none' });
	let panel = $state<HTMLElement>();

	// Другой товар или язык — разбор сворачивается
	$effect.pre(() => {
		void product.id;
		void i18n.lang;
		expanded = false;
		advisor = reviews = { state: 'none' };
	});

	const STATUS: Record<string, { badge: string; icon: string; cls: string }> = {
		great_deal: { badge: 'is-green', icon: 'check', cls: 'is-great-deal' },
		overpriced: { badge: 'is-amber', icon: 'chart', cls: 'is-overpriced' },
		fair_price: { badge: 'is-violet', icon: 'spark', cls: 'is-fair-price' }
	};

	async function toggle() {
		if (expanded) {
			expanded = false;
			advisor = reviews = { state: 'none' };
			return;
		}
		expanded = true;
		const id = product.id;
		const lang = i18n.lang;
		const current = () => expanded && product.id === id && i18n.lang === lang;
		const unlocked = catalog.unlocked;
		if (unlocked) advisor = { state: 'loading' };
		reviews = { state: 'loading' };
		await Promise.all([
			unlocked &&
				cachedAi<Advisor>(`advisor:${id}:${lang}`, `/api/ai/price-advisor/${encodeURIComponent(id)}?lang=${lang}`).then(
					(data) => current() && (advisor = data && !data.error ? { state: 'done', data } : { state: 'none' }),
					() => current() && (advisor = { state: 'none' })
				),
			cachedAi<Reviews>(`reviews:${id}:${lang}`, `/api/ai/reviews-summary/${encodeURIComponent(id)}?lang=${lang}`).then(
				(data) => current() && (reviews = data && !data.error && Array.isArray(data.pros) ? { state: 'done', data } : { state: 'none' }),
				() => current() && (reviews = { state: 'none' })
			)
		]);
		// На невысоких экранах разбор не помещается — подводим его к глазам
		if (current()) panel?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
	}

	const texts = (list: unknown): string[] => (Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : []);
</script>

<div class="sheet__ai-section">
	<button class={['sheet__ai-toggle', expanded && 'is-open']} type="button" id="sheet-ai-toggle" aria-expanded={expanded} aria-controls="sheet-ai-panel" onclick={toggle}>
		<svg class="sheet__ai-toggle-spark"><use href="#i-spark" /></svg>
		<span>{t('ai.sheetToggle')}</span>
		<svg class="sheet__ai-chevron"><use href="#i-chevron-down" /></svg>
	</button>

	<div class="sheet__ai-panel" id="sheet-ai-panel" hidden={!expanded} bind:this={panel}>
		{#if advisor.state === 'loading'}
			<div class="sheet__ai-advisor" id="sheet-ai-advisor"><div class="ai-skeleton ai-skeleton-box"></div></div>
		{:else if advisor.state === 'done'}
			{@const s = STATUS[advisor.data.status ?? ''] ?? STATUS.fair_price}
			{@const target = Number(advisor.data.target_price)}
			<div class="sheet__ai-advisor {s.cls}" id="sheet-ai-advisor">
				<div class="ai-advisor__head">
					<span class="ai-advisor__badge {s.badge}"><svg><use href="#i-{s.icon}" /></svg>{advisor.data.badge ?? ''}</span>
					<span class="ai-advisor__tag"><svg><use href="#i-spark" /></svg>ArzonOL AI</span>
				</div>
				<p class="ai-advisor__text">{advisor.data.advice ?? ''}</p>
				{#if target > 0}
					<button class="ai-advisor__action" type="button" data-alert-target={target} onclick={(e) => dialogs.openAlert(product.id, e, Math.round(target))}>
						<svg><use href="#i-bell" /></svg>
						{t('ai.setTargetPrice')}: {money(target)}
					</button>
				{/if}
			</div>
		{/if}

		{#if reviews.state === 'loading'}
			<div class="sheet__ai-reviews" id="sheet-ai-reviews"><div class="ai-skeleton ai-skeleton-box ai-skeleton-box--reviews"></div></div>
		{:else if reviews.state === 'done'}
			<div class="sheet__ai-reviews" id="sheet-ai-reviews">
				<div class="ai-reviews__header">
					<h3 class="ai-reviews__title"><svg><use href="#i-spark" /></svg>{t('ai.reviewsSummary')}</h3>
					<span class="ai-reviews__satisfaction">{t('ai.satisfaction')} {reviews.data.rating ?? '—'} / 5.0</span>
				</div>
				<div class="ai-reviews__grid">
					<div class="ai-reviews__col ai-reviews__col--pros">
						<div class="ai-reviews__col-title">{t('ai.pros')}</div>
						<ul class="ai-reviews__list">
							{#each texts(reviews.data.pros) as item, i (i)}
								<li class="ai-reviews__item ai-reviews__item--pro"><svg><use href="#i-check" /></svg><span>{item}</span></li>
							{/each}
						</ul>
					</div>
					<div class="ai-reviews__col ai-reviews__col--cons">
						<div class="ai-reviews__col-title">{t('ai.cons')}</div>
						<ul class="ai-reviews__list">
							{#each texts(reviews.data.cons) as item, i (i)}
								<li class="ai-reviews__item ai-reviews__item--con"><svg><use href="#i-close" /></svg><span>{item}</span></li>
							{/each}
						</ul>
					</div>
				</div>
				<p class="ai-reviews__verdict"><strong>{t('ai.verdict')}:</strong> {reviews.data.verdict ?? ''}</p>
				<p class="ai-reviews__disclaimer">{t('ai.reviewsDisclaimer')}</p>
			</div>
		{/if}
	</div>
</div>
