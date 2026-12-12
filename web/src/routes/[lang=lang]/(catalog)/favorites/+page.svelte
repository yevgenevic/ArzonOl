<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import Results from '#lib/components/Results.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* «Мои цены» — showFavorites старой витрины. Список живёт в браузере:
	   сервер рисует пустую страницу, в поиске её нет */
	const { t } = useI18n();
	const catalog = useCatalog();
	const found = $derived(catalog.products.filter((p) => session.favorites.has(p.id)));

	function clear() {
		session.clearFavorites();
		toast(t('toast.favCleared'));
	}
</script>

<Seo title={t('results.favorites')} noindex />

<Results title={t('results.favorites')} {found} emptyText={t('empty.favorites')} onClear={clear} />
