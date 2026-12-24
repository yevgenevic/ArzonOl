<script lang="ts">
	import { changeAmount, readAmounts, saveAmounts, type Amounts } from '#lib/catalog/amounts.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { toLine, total } from '#lib/catalog/basket.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { priceChange } from '#lib/catalog/tracking.ts';
	import Icon from '#lib/components/Icon.svelte';
	import Results from '#lib/components/Results.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import TrackHints from '#lib/components/TrackHints.svelte';
	import TrackTotal from '#lib/components/TrackTotal.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* «Мои цены» — showFavorites старой витрины. Список живёт в браузере:
	   сервер рисует пустую страницу, в поиске её нет */
	const i18n = useI18n();
	const { t, money } = i18n;
	const catalog = useCatalog();
	const found = $derived(catalog.products.filter((p) => session.favorites.has(p.id)));

	const owner = $derived(session.user?.id ?? 0);
	let amounts = $state.raw<Amounts>({});
	$effect.pre(() => {
		amounts = readAmounts(owner);
	});
	const lines = $derived(found.map((p) => toLine(p, amounts[p.id] ?? 1)));
	// Один товар уже сравнивает его собственная карточка
	const sum = $derived(found.length > 1 ? total(lines) : 0);
	/* Пока вход проверяется, количество и цены магазинов неизвестны: вошедший видел бы
	   чужую сумму и предложение войти. Строка под заголовком место занимает сразу */
	const known = $derived(!!session.user || session.ready);

	function setAmount(id: string, n: number) {
		amounts = changeAmount(amounts, found.map((p) => p.id), id, n);
		saveAmounts(owner, amounts);
	}

	function clear() {
		session.clearFavorites();
		toast(t('toast.favCleared'));
	}
</script>

<Seo title={t('results.favorites')} noindex />

<Results title={t('results.favorites')} {found} note={(p) => priceChange(p, i18n.lang)} onClear={clear}>
	{#if sum}
		<a class="together-link" href="#together"><span>{basketTexts[i18n.lang].together}</span><b>{known ? money(sum) : '…'}</b><Icon name="chevron-down" /></a>
	{/if}
</Results>
{#if sum && known}<TrackTotal {lines} onAmount={setAmount} />{/if}
<TrackHints empty={!found.length} ready={session.ready} />
