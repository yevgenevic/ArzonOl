<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { popular, priceChange, priceDrops, TRACKING } from '#lib/catalog/tracking.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import Card from './Card.svelte';
	import '#lib/styles/tracking.css';

	/* Под списком отслеживаемого: пока он пуст — что здесь будет и с чего начать,
	   и всегда — что подешевело. ready — список уже известен. children встают перед подборкой */
	let { empty, ready, children }: { empty: boolean; ready: boolean; children?: Snippet } = $props();

	const i18n = useI18n();
	const { t } = i18n;
	const catalog = useCatalog();
	const text = $derived(TRACKING[i18n.lang]);

	/* Подборка собирается один раз за вход: нажатая карточка остаётся на месте с
	   закрашенным сердечком, а не исчезает из-под пальца */
	const mode = $derived(ready ? (catalog.unlocked ? 'member' : 'guest') : '');
	const picks = $derived.by(() => {
		if (!mode) return { drops: false, items: [] };
		return untrack(() => {
			const rest = catalog.products.filter((p) => !session.favorites.has(p.id));
			const drops = mode === 'member' ? priceDrops(rest) : [];
			return drops.length ? { drops: true, items: drops } : { drops: false, items: popular(rest) };
		});
	});
</script>

<div class="track-hints" id="track-hints" aria-busy={!ready}>
	{#if ready && empty}
		<div class="track-empty">
			<div>
				<h3 class="track-empty__title">{text.title}</h3>
				<p class="track-empty__text">{session.user ? text.member : text.guest}</p>
			</div>
			<div class="track-empty__actions">
				{#if !session.user}<button class="btn btn--primary" type="button" data-auth="login" onclick={(e) => dialogs.openAuth('login', e)}>{t('auth.login')}</button>{/if}
				<a class={['btn', session.user ? 'btn--primary' : 'btn--ghost']} href="/{i18n.lang}#sections">{text.catalog}</a>
			</div>
		</div>
	{/if}
	{#if ready}{@render children?.()}{/if}
	{#if picks.items.length}
		<section aria-labelledby="track-picks-title">
			<h3 class="track-hints__title" id="track-picks-title">{picks.drops ? text.drops : text.popular}</h3>
			<div class="grid" id="track-picks">
				{#each picks.items as product (product.id)}
					<Card {product} note={priceChange(product, i18n.lang)} />
				{/each}
			</div>
		</section>
	{/if}
</div>
