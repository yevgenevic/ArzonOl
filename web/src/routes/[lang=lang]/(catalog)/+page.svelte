<script lang="ts">
	import CatsGrid from '#lib/components/CatsGrid.svelte';
	import HomeSections from '#lib/components/HomeSections.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { filters } from '#lib/state/filters.svelte.ts';

	const { t } = useI18n();
</script>

<Seo title={t('meta.home.title')} description={t('meta.home.description')} />

<CatsGrid />
<HomeSections filters={filters.value} />
