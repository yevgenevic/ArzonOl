<script lang="ts">
	import { cachedAi } from '#lib/ai/cache.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import type { Advisor, Load, Reviews } from './SheetAiContent.svelte';
	import Lazy from './Lazy.svelte';

	/* ИИ-разбор товара — toggleSheetAi, loadAiPriceAdvisor и loadAiReviewsSummary
	   старой витрины. Свёрнут при каждом открытии и грузится только по клику:
	   иначе лимит запросов кончался после десятка просмотров. Советник по цене —
	   только вошедшим. Ответ модели выводится как текст */
	let { product }: { product: Product } = $props();

	const i18n = useI18n();
	const { t } = i18n;
	const catalog = useCatalog();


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
</script>

<div class="sheet__ai-section">
	<button class={['sheet__ai-toggle', expanded && 'is-open']} type="button" id="sheet-ai-toggle" aria-expanded={expanded} aria-controls="sheet-ai-panel" onclick={toggle}>
		<svg class="sheet__ai-toggle-spark" aria-hidden="true"><use href="#i-spark" /></svg>
		<span>{t('ai.sheetToggle')}</span>
		<svg class="sheet__ai-chevron" aria-hidden="true"><use href="#i-chevron-down" /></svg>
	</button>

	<div class="sheet__ai-panel" id="sheet-ai-panel" hidden={!expanded} bind:this={panel}>
		<Lazy load={() => import('./SheetAiContent.svelte')} when={expanded} props={{ product, advisor, reviews }} />
	</div>
</div>
