<script lang="ts">
	import { api, ApiError } from '#lib/api.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { soldByUnit } from '#lib/catalog/home.ts';
	import { lowestPrice } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product, Showcase } from '#lib/types.ts';

	/* Комплект под бюджет. Готовые примеры приходят со страницей и открываются
	   сразу; свой запрос подбирает сервер. Цены — самые низкие из каталога, они
	   открыты и гостю */
	let { presets }: { presets: Showcase['kits'] } = $props();

	const i18n = useI18n();
	const { t, tr, fill, money } = i18n;
	const catalog = useCatalog();

	const group = (n: number) => n.toLocaleString('ru-RU').replace(/\s/g, ' ');
	const digits = (text: string) => Number(text.replace(/\D/g, '').slice(0, 12));

	let chosen = $state(0);
	/* null — поле ещё не трогали: в нём текст примера на языке страницы */
	let typed = $state<string | null>(null);
	let budgetText = $state<string | null>(null);
	let busy = $state(false);
	let own = $state.raw<{ ids: string[]; budget: number } | null>(null);
	let problem = $state('');

	const preset = $derived(presets[chosen] ?? presets[0]);
	const query = $derived(typed ?? t(`kit.${preset.key}.query`));
	const budget = $derived(budgetText ?? group(preset.budget));
	const shown = $derived(own ?? preset);
	const items = $derived(
		shown.ids.flatMap((id) => {
			const product = catalog.products.find((p) => p.id === id);
			const price = product && lowestPrice(product);
			return product && price ? [{ product, price }] : [];
		})
	);
	const total = $derived(items.reduce((sum, it) => sum + it.price, 0));
	const left = $derived(shown.budget - total);

	function pick(i: number) {
		chosen = i;
		typed = budgetText = own = null;
		problem = '';
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const q = query.trim();
		const limit = digits(budget);
		if (q.length < 2 || !limit || busy) return;
		busy = true;
		try {
			const data = await api<{ items?: { id: string }[]; rationale?: string }>('/api/ai/bundle-builder', {
				method: 'POST',
				body: { query: q, budget: limit, lang: i18n.lang, explain: false }
			});
			const ids = (data.items ?? []).map((it) => it.id);
			own = { ids, budget: limit };
			problem = ids.length ? '' : (data.rationale ?? '');
		} catch (err) {
			problem = t(err instanceof ApiError ? err.key : 'error.generic');
		} finally {
			busy = false;
		}
	}

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<section class="kit" id="kit" aria-labelledby="kit-title">
	<form class="kit__form" onsubmit={submit}>
		<h2 class="section__title" id="kit-title">{t('kit.title')}</h2>
		<p class="home-sub">{t('kit.sub')}</p>
		<label class="kit__label" for="kit-query">{t('ai.bundleQuery')}</label>
		<input class="kit__input" id="kit-query" type="text" required minlength="2" maxlength="200" enterkeyhint="go" autocomplete="off" placeholder={t('ai.bundleQueryPlaceholder')} bind:value={() => query, (v) => (typed = v)} />
		<label class="kit__label" for="kit-budget">{t('ai.bundleBudget')}</label>
		<input class="kit__input" id="kit-budget" type="text" required inputmode="numeric" enterkeyhint="go" autocomplete="off" bind:value={() => budget, (v) => (budgetText = v)} onblur={() => (budgetText = budgetText === null ? null : digits(budgetText) ? group(digits(budgetText)) : '')} />
		<div class="kit__chips">
			{#each presets as p, i (p.key)}
				<button class="kit__chip" type="button" aria-pressed={i === chosen && typed === null && budgetText === null && own === null} data-kit={p.key} onclick={() => pick(i)}>{fill('kit.chip', { name: t(`kit.${p.key}.name`), n: p.budget / 1e6 })}</button>
			{/each}
		</div>
		<button class="btn btn--primary kit__submit" type="submit" disabled={busy}>{t('kit.submit')}</button>
	</form>

	<div class={['kit__result', busy && 'is-busy']} id="kit-result" aria-live="polite" aria-busy={busy}>
		{#if problem}
			<p class="kit__empty">{problem}</p>
		{:else}
			<ul class="kit__items">
				{#each items as { product, price } (product.id)}
					<li>
						<a class="kit__item" href={productPath(product, i18n.lang)} data-kit-item={product.id} onclick={(e) => open(product, e)}>
							<span class="kit__thumb"><img src={product.image} srcset={photoSet(product.image)} sizes="68px" alt="" loading="lazy" /></span>
							<span class="kit__name"><small>{product.brand}</small>{tr(product.title)}</span>
							<b class="kit__price">{group(price)}</b>
						</a>
					</li>
				{/each}
			</ul>
			<div class="kit__sum">
				<p><span>{t('kit.total')}</span>{#if left >= 0}<span>{fill('kit.left', { sum: money(left) })}</span>{/if}</p>
				<p><strong id="kit-total">{money(total)}</strong><span>{fill('kit.of', { sum: group(shown.budget) })}</span></p>
				<span class="kit__meter" style="--p:{Math.min(1, total / shown.budget)}" aria-hidden="true"></span>
				{#if items.some((it) => soldByUnit(it.product))}<p class="kit__note">{t('kit.unitNote')}</p>{/if}
			</div>
		{/if}
	</div>
</section>
