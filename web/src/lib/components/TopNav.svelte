<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { CatalogRefs } from '#lib/types.ts';
	import LangSwitch from './LangSwitch.svelte';
	import RegionSelect from './RegionSelect.svelte';
	import ThemeToggle from './ThemeToggle.svelte';

	let { refs }: { refs: CatalogRefs } = $props();

	const i18n = useI18n();
	const { t, tr } = i18n;
	const home = $derived(`/${i18n.lang}`);
	const path = $derived(page.url.pathname);
</script>

<!-- Верхний навбар: зафиксирован вверху страницы -->
<header class="topnav" id="topnav">
	<div class="topnav__inner">
		<div class="topnav__brand-wrap">
			<a class="topnav__logo" href={home} data-nav="home">
				<img src="/assets/img/logo.png" alt="ArzonOL" class="topnav__logo-img" />
				<span class="topnav__brand">Arzon<span class="brand-green">OL</span></span>
			</a>

			<!-- Категории — ссылки, а не кнопки, как в старой витрине: по ним ходят поисковики -->
			<nav class="topnav__nav" id="topnav-cats" aria-label={t('categories.aria')}>
				<a class={['topnav__link', path === home && 'is-active']} href={home} data-nav="home">{t('nav.home')}</a>
				{#each refs.categories as c (c.id)}
					{@const href = `${home}/category/${c.id}`}
					<a class={['topnav__link', (path === href || path.startsWith(href + '/')) && 'is-active']} {href} data-cat={c.id}>{tr(c.label)}</a>
				{/each}
			</nav>
		</div>

		<!-- Поиск: пока только разметка, работать начнёт на этапе «Каталог» -->
		<div class="topnav__search" id="topnav-search">
			<form class="search__field search__field--top" id="search-form-top" autocomplete="off" role="search" onsubmit={(e) => e.preventDefault()}>
				<svg class="search__icon" aria-hidden="true"><use href="#i-search" /></svg>
				<label class="visually-hidden" for="q-top">{t('search.label')}</label>
				<input
					class="search__input"
					id="q-top"
					name="q-top"
					type="search"
					role="combobox"
					aria-autocomplete="list"
					aria-expanded="false"
					aria-controls="suggest-top"
					aria-keyshortcuts="/"
					enterkeyhint="search"
					placeholder={t('search.placeholder')}
				/>
				<span class="search__keyhint" aria-hidden="true" title={t('search.keyhint')}>/</span>
				<button class="search__clear" type="button" id="search-clear-top" hidden aria-label={t('search.clear')}><svg><use href="#i-close" /></svg></button>
				<button class="search__submit" type="submit" aria-label={t('search.submit')}><svg><use href="#i-arrow-right" /></svg></button>
			</form>
			<div class="search__suggest" id="suggest-top" hidden role="listbox" aria-label={t('search.suggestions')}></div>
		</div>

		<div class="topnav__actions">
			<RegionSelect regions={refs.regions} />
			<ThemeToggle />

			<button class="topnav__btn" type="button" data-nav="favorites" title={t('nav.favorites')} aria-label={t('nav.favorites')}>
				<svg><use href="#i-heart" /></svg>
				<span class="topnav__badge" id="badge-fav" hidden>0</span>
			</button>
			<button class="topnav__btn" type="button" data-open-compare title={t('nav.compare')} aria-label={t('nav.compare')}>
				<svg><use href="#i-compare" /></svg>
				<span class="topnav__badge" id="badge-compare" hidden>0</span>
			</button>
			<LangSwitch />

			<!-- Вход: на сервере страница всегда гостевая -->
			<div class="topnav__auth" id="auth-actions">
				<button class="topnav__btn" type="button" data-auth="login" title={t('nav.account')} aria-label={t('nav.account')}>
					<svg><use href="#i-user" /></svg>
				</button>
			</div>
		</div>
	</div>
</header>
