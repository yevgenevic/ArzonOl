<script lang="ts">
	import CatsGrid from '#lib/components/CatsGrid.svelte';
	import ControlsBar from '#lib/components/ControlsBar.svelte';
	import Faq from '#lib/components/Faq.svelte';
	import HomeSections from '#lib/components/HomeSections.svelte';
	import HowItWorks from '#lib/components/HowItWorks.svelte';
	import KitBuilder from '#lib/components/KitBuilder.svelte';
	import PriceGap from '#lib/components/PriceGap.svelte';
	import RepairPromo from '#lib/components/repair/RepairPromo.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import Viewed from '#lib/components/Viewed.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';
	import type { PageProps } from './$types';
	import '#lib/styles/home.css';

	let { data }: PageProps = $props();

	const { t } = useI18n();
</script>

<Seo title={t('meta.home.title')} description={t('meta.home.description')} />

{#snippet kit()}
	{#if data.showcase?.kits.length}<KitBuilder presets={data.showcase.kits} />{/if}
{/snippet}

<Viewed />
{#if data.showcase}<PriceGap showcase={data.showcase} />{/if}
<CatsGrid />
<!-- Сортировка и магазины относятся к лентам, поэтому стоят прямо над ними -->
<ControlsBar />
{#snippet repair()}<RepairPromo />{/snippet}
<HomeSections filters={filters.value} between={kit} {repair} />
<HowItWorks />
<Faq />
