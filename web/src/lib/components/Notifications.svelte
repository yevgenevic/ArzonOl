<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { productSheet } from '#lib/state/product.svelte.ts';
	import { session, type Notification } from '#lib/state/session.svelte.ts';

	/* Сработавшие цели по цене — renderNotifications старой витрины. Плашка не
	   исчезает рывком, а схлопывается (.notif.is-closing); новое — то, чего не
	   было в прошлой отрисовке: опрос раз в минуту приносит тот же набор */
	const i18n = useI18n();
	const { t, tr, money } = i18n;
	const catalog = useCatalog();

	const key = (n: Notification) => `${n.product_id}:${n.target}`;
	let shown = $state.raw<Notification[]>([]);
	let seen = new Set<string>();
	let fresh = $state(new Set<string>());
	let closing = $state(false);
	let node = $state<HTMLElement>();
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		const list = session.notifications.filter((n) => catalog.products.some((p) => p.id === n.product_id));
		if (!list.length) {
			if (!shown.length || closing || !node) return;
			closing = true;
			const ms = parseFloat(getComputedStyle(node).transitionDuration) * 1000 || 0;
			timer = setTimeout(() => {
				shown = [];
				closing = false;
			}, ms + 20);
			return;
		}
		clearTimeout(timer);
		closing = false;
		fresh = new Set(list.map(key).filter((k) => !seen.has(k)));
		seen = new Set(list.map(key));
		shown = list;
	});
</script>

<div class={['notif', closing && 'is-closing']} id="notifications" hidden={!shown.length} bind:this={node}>
	{#if shown.length}
		<div class="notif__inner">
			<div class="notif__head">
				<svg class={['notif__icon', fresh.size > 0 && 'is-ringing']} aria-hidden="true"><use href="#i-bell" /></svg>
				<span>{t('notif.title')}</span>
				<button class="notif__close" type="button" data-close-notif aria-label={t('sheet.close')} onclick={() => session.dismissNotifications()}>
					<svg aria-hidden="true"><use href="#i-close" /></svg>
				</button>
			</div>
			<div class="notif__list">
				{#each shown as n, i (key(n))}
					{@const p = catalog.products.find((x) => x.id === n.product_id)!}
					<button class={['notif__item', fresh.has(key(n)) && 'is-new']} type="button" data-open={p.id} style="--i:{Math.min(i, 5)}" onclick={(e) => productSheet.open(p, i18n.lang, e.currentTarget, e.detail > 0)}>
						<img src={p.thumbs[0] || p.image} srcset={photoSet(p.thumbs[0] || p.image)} sizes="80px" alt="" loading="lazy" />
						<span class="notif__text">
							<span class="notif__name">{p.brand}, {tr(p.title)}</span>
							<span class="notif__prices">{t('notif.reached')} {money(n.current)} <s>{money(n.target)}</s></span>
						</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</div>
