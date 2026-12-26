<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { lowestPrice } from '#lib/catalog/prices.ts';
	import { createSearch } from '#lib/catalog/search.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { readRecent, rememberSearch, searchBox } from '#lib/state/search.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import { productSheet } from '#lib/state/product.svelte.ts';

	/* Поле поиска с подсказками — перенос wireSearch и renderSuggest старой
	   витрины. Полей два: большое на странице (hero) и в навбаре (top); текст у
	   них общий. Подсказки — комбобокс: фокус остаётся в поле, ↑/↓ двигают
	   активный вариант, Enter выбирает его. children — своя кнопка внутри поля. */
	let { variant, children }: { variant: 'hero' | 'top'; children?: Snippet } = $props();

	const i18n = useI18n();
	const { t, tr, fill, formatPriceFrom } = i18n;
	const catalog = useCatalog();

	// Вид поля задаётся один раз и не меняется
	// svelte-ignore state_referenced_locally
	const top = variant === 'top';
	const ids = top
		? { form: 'search-form-top', input: 'q-top', clear: 'search-clear-top', suggest: 'suggest-top' }
		: { form: 'search-form', input: 'q', clear: 'search-clear', suggest: 'suggest' };

	const home = $derived(`/${i18n.lang}`);
	const urlQuery = $derived(page.route.id?.endsWith('/search') ? (page.url.searchParams.get('q') ?? '').trim() : '');
	const value = $derived(searchBox.typed ?? urlQuery);

	const engine = $derived(createSearch(catalog.products, catalog.refs.categories));

	let input = $state<HTMLInputElement>();
	let open = $state(false);
	let active = $state<number | null>(null);
	let recent = $state<string[]>([]);
	// Esc в type="search" сам стирает текст и шлёт input — подсказки в ответ открываться не должны
	let clearedByEscape = false;

	const query = $derived(value.trim());
	const hits = $derived(query ? engine.search(query, i18n.lang).slice(0, 6) : []);
	const popular = $derived([...catalog.products].sort((a, b) => (b.sold || 0) - (a.sold || 0)).slice(0, 4));
	const chips = $derived(query ? [] : recent);
	const products = $derived(hits.length ? hits : popular);
	const total = $derived(chips.length + products.length);

	const optionId = (index: number) => `${ids.suggest}-opt-${index}`;

	function show() {
		// До загрузки каталога подсказывать нечем, а «ничего не нашлось» было бы неправдой
		if (!catalog.products.length) return;
		recent = readRecent();
		active = null;
		open = true;
	}

	function hide() {
		open = false;
		active = null;
	}

	function move(step: number) {
		if (!total) return;
		active = active === null ? (step > 0 ? 0 : total - 1) : (active + step + total) % total;
	}

	$effect(() => {
		if (active !== null) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
	});

	/* Отправка запроса. reset: false — фокус остаётся в поле, страница не прыгает
	   вверх: к результатам её подведёт сам список (Results). Аналитика спроса пишется и для гостей; её сбой поиску не мешает */
	function submit(text: string) {
		const q = text.trim();
		hide();
		if (!q) {
			searchBox.typed = null;
			void goto(home, { reset: false });
			return;
		}
		searchBox.typed = q;
		rememberSearch(q);
		if (catalog.products.length) {
			fetch('/api/analytics/search', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ query: q, results: engine.search(q, i18n.lang).length, lang: i18n.lang }),
				keepalive: true
			}).catch(() => {});
		}
		void goto(`${home}/search?q=${encodeURIComponent(q)}`, { reset: false });
	}

	// Выбор товара из подсказок открывает его окно; подсказки закрываются
	function pickProduct(product: Product) {
		hide();
		productSheet.open(product, i18n.lang, document.activeElement instanceof HTMLElement ? document.activeElement : null, false);
	}

	function pick(index: number) {
		if (index < chips.length) submit(chips[index]);
		else pickProduct(products[index - chips.length]);
	}

	function onkeydown(e: KeyboardEvent) {
		clearedByEscape = false;
		// Набор через IME тоже шлёт Enter — его не трогаем
		if (e.isComposing) return;
		if (e.key === 'Escape' && !open) {
			clearedByEscape = value !== ''; // второй Esc — браузер очистит поле
		} else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			if (!open) show();
			move(e.key === 'ArrowDown' ? 1 : -1);
		} else if (e.key === 'Enter' && open && active !== null) {
			e.preventDefault();
			pick(active);
			// без активного варианта Enter ищет набранное — обычной отправкой формы
		} else if (e.key === 'Escape' && open) {
			// Закрываем только подсказки: набранный текст остаётся
			e.preventDefault();
			e.stopPropagation();
			hide();
		}
	}

	function oninput(e: Event & { currentTarget: HTMLInputElement }) {
		searchBox.typed = e.currentTarget.value;
		if (clearedByEscape) {
			clearedByEscape = false;
			return;
		}
		show();
	}

	async function clear() {
		searchBox.typed = '';
		hide();
		// Стереть запрос на странице поиска — значит вернуться на главную
		if (urlQuery) await goto(home, { reset: false });
		input?.focus();
	}

	/* Полный плейсхолдер обрезался на телефоне. Не помещается в поле — показываем
	   короткий. Меряем текстом, а не шириной экрана: у языков разная длина */
	let short = $state(false);
	let canvas: CanvasRenderingContext2D | null = null;

	function fit(full: string) {
		if (!input?.clientWidth) return; // поле не отрисовано — мерить не по чему
		canvas ??= document.createElement('canvas').getContext('2d');
		if (!canvas) return;
		const style = getComputedStyle(input);
		canvas.font = style.font || `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
		short = canvas.measureText(full).width > input.clientWidth - 2;
	}

	$effect(() => {
		const full = t('search.placeholder');
		if (!input) return;
		const refit = () => fit(full);
		const observer = new ResizeObserver(refit);
		observer.observe(input);
		void document.fonts?.ready.then(refit);
		return () => observer.disconnect();
	});

	/* Поиск в навбаре появляется, когда большое поле ушло под шапку */
	$effect(() => {
		if (!top) return;
		let ticking = false;
		const update = () => {
			ticking = false;
			const hero = document.querySelector('.hero .search');
			const nav = document.getElementById('topnav');
			searchBox.topVisible = hero ? hero.getBoundingClientRect().bottom < (nav?.offsetHeight ?? 60) : true;
		};
		const onScroll = () => {
			if (ticking) return;
			ticking = true;
			requestAnimationFrame(update);
		};
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll);
		update();
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
		};
	});
</script>

{#snippet item(product: Product, index: number)}
	{@const price = lowestPrice(product)}
	<button class={['suggest__item', active === index && 'is-active']} type="button" id={optionId(index)} data-suggest={product.id} role="option" tabindex="-1" aria-selected={active === index} onclick={() => pickProduct(product)}>
		<img class="suggest__thumb" src={product.thumbs?.[0] || product.image} srcset={photoSet(product.thumbs?.[0] || product.image)} sizes="64px" alt="" loading="lazy" />
		<span>
			<span class="suggest__title">{tr(product.title)}</span><br />
			<span class="suggest__brand">{product.brand}, {price === null ? t('sheet.outOfStock') : formatPriceFrom(price)}</span>
		</span>
	</button>
{/snippet}

{#snippet group(label: string, offset: number)}
	<div class="suggest__group" role="group" aria-label={label}>
		<div class="suggest__label" aria-hidden="true">{label}</div>
		{#each products as product, i (product.id)}
			{@render item(product, offset + i)}
		{/each}
	</div>
{/snippet}

<div class={top ? ['topnav__search', searchBox.topVisible && 'is-visible'] : 'search'} id={top ? 'topnav-search' : undefined} role={top ? undefined : 'search'}>
	<form
		class={['search__field', top && 'search__field--top']}
		id={ids.form}
		action="{home}/search"
		autocomplete="off"
		role={top ? 'search' : undefined}
		onsubmit={(e) => {
			e.preventDefault();
			submit(value);
		}}
	>
		<svg class="search__icon" aria-hidden="true"><use href="#i-search" /></svg>
		<label class="visually-hidden" for={ids.input}>{t('search.label')}</label>
		<input
			class="search__input"
			id={ids.input}
			name="q"
			type="search"
			role="combobox"
			aria-autocomplete="list"
			aria-expanded={open}
			aria-controls={ids.suggest}
			aria-activedescendant={open && active !== null ? optionId(active) : undefined}
			aria-describedby={top ? undefined : 'search-hint'}
			aria-keyshortcuts="/"
			enterkeyhint="search"
			placeholder={t(short ? 'search.placeholderShort' : 'search.placeholder')}
			{value}
			bind:this={input}
			{oninput}
			{onkeydown}
			onfocus={show}
			onblur={hide}
		/>
		{@render children?.()}
		<span class="search__keyhint" aria-hidden="true" title={t('search.keyhint')}>/</span>
		<button class="search__clear" type="button" id={ids.clear} hidden={!value} aria-label={t('search.clear')} onclick={clear}><svg aria-hidden="true"><use href="#i-close" /></svg></button>
		<button class="search__submit" type="submit" aria-label={t('search.submit')}><svg aria-hidden="true"><use href="#i-arrow-right" /></svg></button>
	</form>
	{#if !top}<span class="visually-hidden" id="search-hint">{t('search.hint')}</span>{/if}
	<!-- Список открыт, только пока фокус в поле: Tab на соседнюю кнопку его закрывает.
	     Нажатие на вариант не должно уводить фокус из поля: иначе список закрылся бы раньше клика -->
	<div class="search__suggest" id={ids.suggest} hidden={!open} role="listbox" aria-label={t('search.suggestions')} tabindex="-1" onmousedown={(e) => e.preventDefault()}>
		{#if open}
			{#if !query}
				{#if chips.length}
					<div class="suggest__group" role="group" aria-label={t('suggest.recent')}>
						<div class="suggest__label" aria-hidden="true">{t('suggest.recent')}</div>
						<div class="suggest__chips">
							{#each chips as text, i (i)}
								<button class={['suggest__chip', active === i && 'is-active']} type="button" id={optionId(i)} role="option" tabindex="-1" aria-selected={active === i} data-recent={text} title={text} onclick={() => submit(text)}>{text}</button>
							{/each}
						</div>
					</div>
				{/if}
				{@render group(t('suggest.popular'), chips.length)}
			{:else if hits.length}
				{#each hits as product, i (product.id)}
					{@render item(product, i)}
				{/each}
			{:else}
				<p class="suggest__empty" role="status">{fill('suggest.nothing', { q: query })}</p>
				{@render group(t('suggest.popular'), 0)}
			{/if}
		{/if}
	</div>
</div>
