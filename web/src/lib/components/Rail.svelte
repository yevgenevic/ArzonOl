<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { assistant } from '#lib/state/assistant.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import Icon from './Icon.svelte';

	/* Окно каталога живёт в макете: панель только просит его открыть */

	const i18n = useI18n();
	const { t } = i18n;
	const home = $derived(`/${i18n.lang}`);
	const path = $derived(page.url.pathname);
	const inCategory = $derived(path.startsWith(home + '/category/'));
	const inFavorites = $derived(path === home + '/favorites');
	const inCabinet = $derived(path === home + '/cabinet');

	/* Кабинет — только вошедшему: гостю — окно входа */
	function account(e: MouseEvent) {
		if (!session.guest) return;
		e.preventDefault();
		dialogs.openAuth('login', e);
	}
</script>

<!-- Нижний бар — только на телефоне (5 вкладок) -->
<nav class="rail" id="rail" aria-label={t('categories.aria')}>
	<a class={['rail__link', path === home && 'is-active']} href={home} data-nav="home" aria-current={path === home ? 'page' : undefined}>
		<Icon name="home" />
		<span>{t('nav.home')}</span>
	</a>
	<button class={['rail__link', inCategory && 'is-active']} type="button" data-open-catalog aria-current={inCategory ? 'page' : undefined} onclick={(e) => dialogs.openCatalog(e)}>
		<Icon name="grid" />
		<span>{t('nav.catalog')}</span>
	</button>
	<!-- Помощник в центре: отдельная кнопка висела поверх карточек. Сравнение — в шапке -->
	<button class="rail__link rail__link--ai" type="button" id="rail-assistant" aria-controls="ai-assistant" aria-expanded={assistant.open} onclick={assistant.toggle}>
		<Icon name={assistant.open ? 'close' : 'spark'} />
		<span>{t('nav.assistant')}</span>
	</button>
	<a class={['rail__link', inFavorites && 'is-active']} href="{home}/favorites" data-nav="favorites" aria-current={inFavorites ? 'page' : undefined}>
		<Icon name="heart" />
		<span>{t('nav.favorites')}</span>
		<span class="rail__badge" id="rail-badge-fav" hidden={!session.favorites.size}>{session.favorites.size}</span>
	</a>
	<a class={['rail__link', inCabinet && 'is-active']} href="{home}/cabinet" data-nav="account" aria-current={inCabinet ? 'page' : undefined} onclick={account}>
		<Icon name="user" />
		<span>{t('nav.account')}</span>
	</a>
</nav>
