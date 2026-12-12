<script lang="ts">
	import { cachedAi } from '#lib/ai/cache.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	/* Вердикт сравнения от AI — loadAiCompareVerdict старой витрины.
	   Сбой или нет ключа — блок просто не появляется. Ответ модели — только текст */
	let { ids }: { ids: string[] } = $props();

	const i18n = useI18n();
	const { t } = i18n;
	const catalog = useCatalog();

	type Verdict = { key_differences?: unknown; recommendations?: { product_id?: string; title?: string; for_whom?: string }[]; best_value?: string; error?: string };
	let result = $state.raw<{ state: 'loading' } | { state: 'done'; data: Verdict } | { state: 'none' }>({ state: 'loading' });

	$effect(() => {
		const list = ids.slice(0, 4);
		const key = `compare:${[...list].sort().join(',')}:${i18n.lang}:${catalog.unlocked}`;
		let live = true;
		result = { state: 'loading' };
		cachedAi<Verdict>(key, '/api/ai/compare-verdict', { method: 'POST', body: { product_ids: list, lang: i18n.lang } }).then(
			(data) => live && (result = data && !data.error && Array.isArray(data.key_differences) ? { state: 'done', data } : { state: 'none' }),
			() => live && (result = { state: 'none' })
		);
		return () => (live = false);
	});

	const texts = (list: unknown): string[] => (Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : []);
</script>

{#if result.state === 'loading'}
	<div class="compare-modal__ai-verdict"><div class="ai-skeleton ai-skeleton-box ai-skeleton-box--verdict"></div></div>
{:else if result.state === 'done'}
	<div class="compare-modal__ai-verdict">
		<div class="compare-ai__head">
			<h3 class="compare-ai__title"><svg aria-hidden="true"><use href="#i-spark" /></svg>{t('ai.compareVerdict')}</h3>
			<span class="ai-advisor__tag"><svg aria-hidden="true"><use href="#i-spark" /></svg>ArzonOL AI</span>
		</div>
		<div class="compare-ai__differences">
			<div class="compare-ai__section-label">{t('ai.keyDifferences')}</div>
			<div class="compare-ai__diff-list">
				{#each texts(result.data.key_differences) as d, i (i)}
					<div class="compare-ai__diff-item"><svg aria-hidden="true"><use href="#i-check" /></svg><span>{d}</span></div>
				{/each}
			</div>
		</div>
		<div class="compare-ai__recommendations">
			{#each Array.isArray(result.data.recommendations) ? result.data.recommendations : [] as r, i (i)}
				<div class="compare-ai__rec-card">
					<div class="compare-ai__rec-title">{r?.title || r?.product_id || ''}</div>
					<p class="compare-ai__rec-text">{r?.for_whom ?? ''}</p>
				</div>
			{/each}
		</div>
		<div class="compare-ai__best-value">
			<div class="compare-ai__best-icon"><svg aria-hidden="true"><use href="#i-spark" /></svg></div>
			<div class="compare-ai__best-content">
				<div class="compare-ai__best-label">{t('ai.bestValue')}</div>
				<p class="compare-ai__best-text">{result.data.best_value ?? ''}</p>
			</div>
		</div>
	</div>
{/if}
