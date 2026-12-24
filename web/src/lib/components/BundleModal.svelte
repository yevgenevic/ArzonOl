<script lang="ts">
	import { api, ApiError } from '#lib/api.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { COMPARE_LIMIT, session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* ИИ-сборщик комплекта под бюджет — #bundle-modal, openBundleModal и
	   submitBundleBuilder старой витрины. Гостю сервер не отдаёт ни цен, ни
	   магазина; всё из ответа модели выводится как текст */
	const i18n = useI18n();
	const { t, money } = i18n;
	const catalog = useCatalog();
	const overlay = createOverlay({ lockScroll: true, onEscape: () => dialogs.closeBundle() });

	type Item = { id: string; brand?: string; title?: string; image?: string; price?: number | null };
	type Bundle = { bundle_title?: string; rationale?: string; items?: Item[]; total_price?: number | null; total_savings?: number | null };

	let node = $state<HTMLElement>();
	let query = $state('');
	let budget = $state<number | null>(null);
	let busy = $state(false);
	let result = $state.raw<{ state: 'none' } | { state: 'loading' } | { state: 'done'; data: Bundle } | { state: 'error'; text: string }>({ state: 'none' });

	/* data-query перечисляет сами товары: поиск идёт по названиям каталога,
	   от общих слов вроде «техника» совпадений не будет */
	const PRESETS = [
		{ label: 'ai.bundlePresetKitchen', query: 'варочная панель духовой посудомоечная микроволновая кофемашина', budget: 15000000 },
		{ label: 'ai.bundlePresetBedroom', query: 'ламинат обои краска гипсокартон утеплитель', budget: 8000000 },
		{ label: 'ai.bundlePresetLiving', query: 'диван тумба телевизор стеллаж комод', budget: 12000000 }
	];

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		if (dialogs.bundle) {
			const { trigger, byPointer } = dialogs.takeOpener();
			overlay.show(trigger, byPointer);
		} else {
			overlay.hide();
		}
	});

	async function submit(e?: SubmitEvent) {
		e?.preventDefault();
		const q = query.trim();
		if (!q || busy) return;
		busy = true;
		result = { state: 'loading' };
		try {
			const data = await api<Bundle>('/api/ai/bundle-builder', {
				method: 'POST',
				body: { query: q, budget: budget && budget > 0 ? Math.trunc(budget) : null, lang: i18n.lang }
			});
			result = { state: 'done', data };
		} catch (err) {
			result = { state: 'error', text: t(err instanceof ApiError ? err.key : 'error.generic') };
		} finally {
			busy = false;
		}
	}

	function preset(p: (typeof PRESETS)[number]) {
		query = p.query;
		budget = p.budget;
		void submit();
	}

	const items = $derived(result.state === 'done' && Array.isArray(result.data.items) ? result.data.items.filter((it) => it && typeof it.id === 'string') : []);

	/* Тот же лимит, что у кнопки в карточке: лишнее не добавляем, а говорим об этом */
	function addAll() {
		const fresh = items.map((it) => it.id).filter((id) => catalog.products.some((p) => p.id === id) && !session.compare.has(id));
		const room = Math.max(0, COMPARE_LIMIT - session.compare.size);
		for (const id of fresh.slice(0, room)) session.toggleCompare(id);
		dialogs.closeBundle();
		toast(t(fresh.length > room ? 'toast.compareLimit' : 'ai.bundleAdded'));
	}

	const priceText = (v: number | null | undefined) => (typeof v === 'number' ? money(v) : t('gate.pricesHidden'));
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает окно в overlay.svelte.ts) -->
<div class="overlay overlay--bundle" id="bundle-modal" role="dialog" aria-modal="true" aria-labelledby="bundle-modal-title" tabindex="-1" hidden bind:this={node} onclick={(e) => e.target === node && dialogs.closeBundle()}>
	<div class="bundle-modal">
		<button class="bundle-modal__close" type="button" data-close-bundle-modal aria-label={t('sheet.close')} onclick={() => dialogs.closeBundle()}><svg aria-hidden="true"><use href="#i-close" /></svg></button>

		<div class="bundle-modal__head">
			<h2 class="bundle-modal__title" id="bundle-modal-title">{t('ai.bundleTitle')}</h2>
			<p class="bundle-modal__subtitle">{t('ai.bundleSubtitle')}</p>
		</div>

		<form class="bundle-modal__form" id="bundle-form" onsubmit={submit}>
			<div class="bundle-modal__row">
				<div class="bundle-modal__field bundle-modal__field--query">
					<label class="form-label" for="bundle-query-input">{t('ai.bundleQuery')}</label>
					<input class="form-input" id="bundle-query-input" type="text" enterkeyhint="go" required placeholder={t('ai.bundleQueryPlaceholder')} bind:value={query} />
				</div>
				<div class="bundle-modal__field bundle-modal__field--budget">
					<label class="form-label" for="bundle-budget-input">{t('ai.bundleBudget')}</label>
					<input class="form-input" id="bundle-budget-input" type="number" step="500000" min="500000" inputmode="numeric" enterkeyhint="go" placeholder="10 000 000" bind:value={budget} />
				</div>
			</div>

			<div class="bundle-presets" id="bundle-presets">
				{#each PRESETS as p (p.label)}
					<button type="button" class="bundle-chip" data-query={p.query} data-budget={p.budget} onclick={() => preset(p)}>{t(p.label)}</button>
				{/each}
			</div>

			<button class="btn btn--primary bundle-modal__submit" type="submit" id="bundle-submit-btn" disabled={busy}>
				<svg aria-hidden="true"><use href="#i-spark" /></svg>
				<span>{t('ai.bundleSubmit')}</span>
			</button>
		</form>

		<div class="bundle-results" id="bundle-results" hidden={result.state === 'none'}>
			{#if result.state === 'loading'}
				<div class="ai-skeleton ai-skeleton-box ai-skeleton-box--bundle"></div>
			{:else if result.state === 'error'}
				<p class="empty">{result.text}</p>
			{:else if result.state === 'done'}
				<div class="bundle-results__header">
					<h3 class="bundle-results__title">{result.data.bundle_title ?? ''}</h3>
				</div>
				<div class="bundle-results__rationale">
					<svg class="bundle-results__spark" aria-hidden="true"><use href="#i-spark" /></svg>
					{result.data.rationale ?? ''}
				</div>
				<div class="bundle-results__list">
					{#each items as it (it.id)}
						<div class="bundle-product-card">
							<img src={it.image} srcset={photoSet(it.image)} sizes="80px" alt={it.title ?? ''} loading="lazy" />
							<div class="bundle-product-card__info">
								<div class="bundle-product-card__brand">{it.brand ?? ''}</div>
								<div class="bundle-product-card__title">{it.title ?? ''}</div>
								<div class="bundle-product-card__price">{priceText(it.price)}</div>
							</div>
						</div>
					{/each}
				</div>
				{#if items.length}
					<div class="bundle-summary-bar">
						<div class="bundle-summary-bar__totals">
							<span class="bundle-summary-bar__total-val">{priceText(result.data.total_price)}</span>
							{#if (result.data.total_savings ?? 0) > 0}
								<span class="bundle-summary-bar__savings">{t('ai.bundleSavings')} {money(result.data.total_savings as number)}</span>
							{/if}
						</div>
						<button class="btn btn--primary" type="button" data-bundle-add-compare={items.map((it) => it.id).join(',')} onclick={addAll}>
							<svg aria-hidden="true"><use href="#i-compare" /></svg>
							<span>{t('ai.bundleAddCompare')}</span>
						</button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>
