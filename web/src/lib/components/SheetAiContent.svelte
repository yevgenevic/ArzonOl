<script lang="ts" module>
	export type Advisor = { status?: string; badge?: string; advice?: string; target_price?: number | string | null; error?: string };
	export type Reviews = { rating?: number | string | null; pros?: string[]; cons?: string[]; verdict?: string; error?: string };
	export type Load<T> = { state: 'loading' } | { state: 'done'; data: T } | { state: 'none' };
</script>

<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import type { Product } from '#lib/types.ts';

	/* Содержимое ИИ-разбора: грузится при первом раскрытии. Ответ модели — только текст */
	let { product, advisor, reviews }: { product: Product; advisor: Load<Advisor>; reviews: Load<Reviews> } = $props();

	const { t, money } = useI18n();

	const STATUS: Record<string, { badge: string; icon: string; cls: string }> = {
		great_deal: { badge: 'is-green', icon: 'check', cls: 'is-great-deal' },
		overpriced: { badge: 'is-amber', icon: 'chart', cls: 'is-overpriced' },
		fair_price: { badge: 'is-violet', icon: 'spark', cls: 'is-fair-price' }
	};

	const texts = (list: unknown): string[] => (Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : []);
</script>

{#if advisor.state === 'loading'}
	<div class="sheet__ai-advisor" id="sheet-ai-advisor"><div class="ai-skeleton ai-skeleton-box"></div></div>
{:else if advisor.state === 'done'}
	{@const s = STATUS[advisor.data.status ?? ''] ?? STATUS.fair_price}
	{@const target = Number(advisor.data.target_price)}
	<div class="sheet__ai-advisor {s.cls}" id="sheet-ai-advisor">
		<div class="ai-advisor__head">
			<span class="ai-advisor__badge {s.badge}"><svg aria-hidden="true"><use href="#i-{s.icon}" /></svg>{advisor.data.badge ?? ''}</span>
			<span class="ai-advisor__tag"><svg aria-hidden="true"><use href="#i-spark" /></svg>ArzonOL AI</span>
		</div>
		<p class="ai-advisor__text">{advisor.data.advice ?? ''}</p>
		{#if target > 0}
			<button class="ai-advisor__action" type="button" data-alert-target={target} onclick={(e) => dialogs.openAlert(product.id, e, Math.round(target))}>
				<svg aria-hidden="true"><use href="#i-bell" /></svg>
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
			<h3 class="ai-reviews__title"><svg aria-hidden="true"><use href="#i-spark" /></svg>{t('ai.reviewsSummary')}</h3>
			<span class="ai-reviews__satisfaction">{t('ai.satisfaction')} {reviews.data.rating ?? '—'} / 5.0</span>
		</div>
		<div class="ai-reviews__grid">
			<div class="ai-reviews__col ai-reviews__col--pros">
				<div class="ai-reviews__col-title">{t('ai.pros')}</div>
				<ul class="ai-reviews__list">
					{#each texts(reviews.data.pros) as item, i (i)}
						<li class="ai-reviews__item ai-reviews__item--pro"><svg aria-hidden="true"><use href="#i-check" /></svg><span>{item}</span></li>
					{/each}
				</ul>
			</div>
			<div class="ai-reviews__col ai-reviews__col--cons">
				<div class="ai-reviews__col-title">{t('ai.cons')}</div>
				<ul class="ai-reviews__list">
					{#each texts(reviews.data.cons) as item, i (i)}
						<li class="ai-reviews__item ai-reviews__item--con"><svg aria-hidden="true"><use href="#i-close" /></svg><span>{item}</span></li>
					{/each}
				</ul>
			</div>
		</div>
		<p class="ai-reviews__verdict"><strong>{t('ai.verdict')}:</strong> {reviews.data.verdict ?? ''}</p>
		<p class="ai-reviews__disclaimer">{t('ai.reviewsDisclaimer')}</p>
	</div>
{/if}
