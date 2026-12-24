<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { searchBox } from '#lib/state/search.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import type { CatalogRefs } from '#lib/types.ts';
	import LangSwitch from './LangSwitch.svelte';
	import RegionSelect from './RegionSelect.svelte';
	import SearchBox from './SearchBox.svelte';
	import ThemeToggle from './ThemeToggle.svelte';

	let { refs }: { refs: CatalogRefs } = $props();

	const i18n = useI18n();
	const { t, tr } = i18n;
	const home = $derived(`/${i18n.lang}`);
	const path = $derived(page.url.pathname);
	const user = $derived(session.user);
	// Буква для аватара; эмодзи или знак — иконка человека
	const letter = $derived.by(() => {
		const first = firstGrapheme(user?.name || user?.email || '');
		return /^[\p{L}\p{N}]/u.test(first) ? first.toLocaleUpperCase() : '';
	});
</script>

<!-- Верхний навбар: зафиксирован вверху страницы -->
<header class={['topnav', searchBox.topVisible && 'has-search-visible']} id="topnav">
	<div class="topnav__inner">
		<div class="topnav__brand-wrap">
			<a class="topnav__logo" href={home} data-nav="home">
				<img src="/logo-turquoise.webp" alt="ArzonOL" class="topnav__logo-img" />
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

		<SearchBox variant="top" />

		<div class="topnav__actions">
			<RegionSelect regions={refs.regions} />
			<ThemeToggle />

			<a class="topnav__btn" href="{home}/favorites" data-nav="favorites" title={t('nav.favorites')} aria-label={t('nav.favorites')}>
				<svg aria-hidden="true"><use href="#i-heart" /></svg>
				<span class="topnav__badge" id="badge-fav" hidden={!session.favorites.size}>{session.favorites.size}</span>
			</a>
			<button class="topnav__btn" type="button" data-open-compare title={t('nav.compare')} aria-label={t('nav.compare')} onclick={(e) => dialogs.openDrawer(e)}>
				<svg aria-hidden="true"><use href="#i-compare" /></svg>
				<span class="topnav__badge" id="badge-compare" hidden={!session.compare.size}>{session.compare.size}</span>
			</button>
			<LangSwitch />

			<!-- Вход: на сервере страница всегда гостевая -->
			<div class="topnav__auth" id="auth-actions">
				{#if user}
					<a class="topnav__user" id="user-menu-btn" href="{home}/cabinet" title={user.email}>
						<span class="topnav__user-avatar">{#if letter}{letter}{:else}<svg aria-hidden="true"><use href="#i-user" /></svg>{/if}</span>
						<span class="topnav__user-name">{user.name || user.email.split('@')[0]}</span>
					</a>
				{:else}
					<button class="topnav__btn" type="button" data-auth="login" title={t('nav.account')} aria-label={t('nav.account')} onclick={(e) => (session.guest ? dialogs.openAuth('login', e) : goto(`${home}/cabinet`))}>
						<svg aria-hidden="true"><use href="#i-user" /></svg>
					</button>
				{/if}
			</div>
		</div>
	</div>
</header>
