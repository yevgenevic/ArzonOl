<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import Icon from './Icon.svelte';

	/* Окно каталога живёт в макете: панель только просит его открыть */
	let { onOpenCatalog }: { onOpenCatalog: (trigger: HTMLElement, byPointer: boolean) => void } = $props();

	const i18n = useI18n();
	const { t } = i18n;
	const home = $derived(`/${i18n.lang}`);
	const path = $derived(page.url.pathname);
	const inCategory = $derived(path.startsWith(home + '/category/'));
</script>

<!-- Нижний бар — только на телефоне (5 вкладок) -->
<nav class="rail" id="rail" aria-label={t('categories.aria')}>
	<a class={['rail__link', path === home && 'is-active']} href={home} data-nav="home" aria-current={path === home ? 'page' : undefined}>
		<Icon name="house" />
		<span>{t('nav.home')}</span>
	</a>
	<button class={['rail__link', inCategory && 'is-active']} type="button" data-open-catalog aria-current={inCategory ? 'page' : undefined} onclick={(e) => onOpenCatalog(e.currentTarget, e.detail > 0)}>
		<Icon name="grid" />
		<span>{t('nav.catalog')}</span>
	</button>
	<button class="rail__link" type="button" data-nav="favorites">
		<Icon name="heart" />
		<span>{t('nav.favorites')}</span>
		<span class="rail__badge" id="rail-badge-fav" hidden>0</span>
	</button>
	<button class="rail__link" type="button" data-open-compare>
		<Icon name="compare" />
		<span>{t('nav.compare')}</span>
		<span class="rail__badge" id="rail-badge-compare" hidden>0</span>
	</button>
	<button class="rail__link" type="button" data-nav="account">
		<Icon name="user" />
		<span>{t('nav.account')}</span>
	</button>
</nav>
