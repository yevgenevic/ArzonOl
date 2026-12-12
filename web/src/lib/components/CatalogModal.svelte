<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import Icon from './Icon.svelte';

	/* Окно «Каталог»: список категорий для телефона. Открывается из нижней панели */
	const i18n = useI18n();
	const { t, tr, plural } = i18n;
	const catalog = useCatalog();
	const overlay = createOverlay({ lockScroll: true });

	let node = $state<HTMLElement>();
	$effect(() => {
		if (node) overlay.attach(node);
	});

	// Любой переход, в том числе «Назад» в браузере, закрывает окно: иначе оно
	// осталось бы поверх другой страницы
	beforeNavigate(() => overlay.hide());

	const current = $derived(page.route.id?.endsWith('/category/[id]') ? page.params.id : undefined);

	export function show(trigger?: HTMLElement | null, byPointer?: boolean) {
		overlay.show(trigger, byPointer);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает окно в overlay.svelte.ts) -->
<div class="overlay overlay--catalog" id="catalog-modal" role="dialog" aria-modal="true" aria-labelledby="catalog-modal-title" tabindex="-1" hidden bind:this={node} onclick={(e) => e.target === node && overlay.hide()}>
	<div class="catalog-drawer">
		<div class="catalog-drawer__head">
			<div class="catalog-drawer__title-wrap">
				<svg class="catalog-drawer__icon"><use href="#i-grid" /></svg>
				<h2 class="catalog-drawer__title" id="catalog-modal-title">{t('nav.catalog')}</h2>
			</div>
			<button class="catalog-drawer__close" type="button" data-close-catalog aria-label={t('sheet.close')} onclick={() => overlay.hide()}><Icon name="close" /></button>
		</div>
		<div class="catalog-drawer__list" id="catalog-drawer-list">
			{#each catalog.refs.categories as c (c.id)}
				{@const count = catalog.products.filter((p) => p.cat === c.id).length}
				<a class={['catalog-drawer__item', current === c.id && 'is-active']} href="/{i18n.lang}/category/{c.id}" data-cat={c.id} style="--cat:{c.icon}" onclick={() => overlay.hide()}>
					<span class="catalog-drawer__item-icon"><Icon name={c.glyph} /></span>
					<div class="catalog-drawer__item-info">
						<span class="catalog-drawer__item-name">{tr(c.label)}</span>
						<span class="catalog-drawer__item-meta">{count} {plural('count', count)} · {tr(c.hint)}</span>
					</div>
					<svg class="catalog-drawer__item-arrow"><use href="#i-chevron-right" /></svg>
				</a>
			{/each}
		</div>
	</div>
</div>
