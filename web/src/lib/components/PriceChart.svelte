<script lang="ts">
	import { chartDate, chartModel } from '#lib/catalog/chart.ts';
	import { priceHistory, priceTrend } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Product } from '#lib/types.ts';

	/* График истории цен — renderPriceChart старой витрины. Рисуется в настоящих
	   пикселях ширины блока; ширину знает только видимый блок, поэтому её
	   отслеживает bind:clientWidth */
	let { product }: { product: Product } = $props();

	const i18n = useI18n();
	const { t, money } = i18n;

	let width = $state(0);
	let box = $state<HTMLElement>();
	let measure: CanvasRenderingContext2D | null = null;

	const trend = $derived(priceTrend(product));
	const history = $derived(priceHistory(product));
	const pct = $derived(Math.abs(trend.percent));
	const badge = $derived(
		history.length < 2
			? ''
			: trend.isDrop && pct > 0
				? `${t('chart.trendDown')} ${pct}%` + (trend.isAllTimeLow ? ` · ${t('chart.bestTime')}` : '')
				: !trend.isDrop && pct > 0
					? `${t('chart.trendUp')} ${pct}%`
					: trend.isAllTimeLow
						? t('chart.allTimeLow')
						: ''
	);

	/* Ширина подписи 12px. Запас 6%: canvas не знает tabular-nums */
	function textW(text: string, weight = 400): number {
		measure ??= document.createElement('canvas').getContext('2d');
		if (!measure || !box) return [...text].length * 7.2;
		measure.font = `${weight} 12px ${getComputedStyle(box).fontFamily}`;
		return measure.measureText(text).width * 1.06;
	}

	const model = $derived(
		history.length >= 2 && width && box
			? chartModel(history, { width, textW, money, date: (raw, full) => chartDate(raw, i18n.lang, full), t })
			: null
	);
</script>

<div class="sheet__chart-header">
	<div class="sheet__chart-title-wrap">
		<svg class="sheet__chart-icon" aria-hidden="true"><use href="#i-chart" /></svg>
		<span class="sheet__chart-title">{t('chart.title')}</span>
	</div>
	<span class={['sheet__trend-badge', !trend.isDrop && pct > 0 && 'is-up']} id="sheet-trend-badge">{badge}</span>
</div>
<div class="sheet__chart-canvas" id="sheet-chart" bind:this={box} bind:clientWidth={width}>
	{#if history.length < 2}
		{t('chart.noHistory')}
	{:else if model}
		<!-- Числа — в aria-label целиком: точки не в Tab, а подсказки <title> видны только мыши -->
		<svg class="chart" width={model.W} height={model.H} viewBox="0 0 {model.W} {model.H}" role="img" aria-label={model.aria}>
			{#if !model.flat}<path class="chart__level" d={model.levels} />{/if}
			<path class="chart__area" d={model.area} />
			<path class="chart__line" d={model.line} />
			{#each model.labels as l, i (i)}
				<text class={['chart__label', l.now && 'chart__label--now']} x={l.x} y={l.y} text-anchor={l.anchor}>{l.text}</text>
			{/each}
			{#each model.points as pt, i (i)}
				<g class="chart__pt">
					<circle class="chart__hit" cx={pt.x} cy={pt.y} r="12"><title>{pt.title}</title></circle>
					<circle class={['chart__dot', pt.now && 'chart__dot--now']} cx={pt.x} cy={pt.y} r="3.5" />
				</g>
			{/each}
		</svg>
	{/if}
</div>
