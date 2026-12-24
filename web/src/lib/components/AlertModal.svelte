<script lang="ts">
	import { untrack } from 'svelte';
	import { ALERT } from '#lib/alert.ts';
	import { ApiError } from '#lib/api.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestOffer } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* Своя цена на товар — #alert-modal старой витрины. Открывается поверх товара.
	   Письмо уходит на почту аккаунта, другой не спрашиваем */
	const i18n = useI18n();
	const { t, money } = i18n;
	const text = $derived(ALERT[i18n.lang]);
	const catalog = useCatalog();
	const overlay = createOverlay({ onEscape: () => dialogs.closeAlert() });

	let node = $state<HTMLElement>();
	let target = $state<number | null>(null);
	let busy = $state(false);
	let error = $state('');
	let productId = $state('');
	/* Выбор общий для всех товаров: сервер помнит его за человеком. Ещё не выбирал — предлагаем письмо */
	let letters = $state(true);
	const canWrite = $derived(!!catalog.refs.passwordReset && !!session.user);
	// Нет в наличии — самой низкой цены нет
	const best = $derived(bestOffer(catalog.products.find((p) => p.id === productId)));

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		const id = dialogs.alertFor;
		if (id) {
			// Пока окно уходит, оно уже не active: повторное открытие разворачивает его обратно
			if (overlay.active && untrack(() => productId) === id) return;
			productId = id;
			// Нет в наличии — подсказать цель не от чего, человек назовёт её сам
			const cheapest = bestOffer(catalog.products.find((p) => p.id === id));
			target = dialogs.takeAlertTarget() ?? (cheapest ? Math.round(cheapest.price * 0.9) : null);
			letters = untrack(() => session.user?.priceLetters) ?? true;
			error = '';
			const { trigger } = dialogs.takeOpener();
			overlay.show(trigger, false);
		} else {
			overlay.hide();
		}
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		error = '';
		busy = true;
		try {
			const goal = Number.isFinite(target) ? Math.trunc(target as number) : null;
			await session.track(productId, goal, canWrite ? letters : undefined);
			if (canWrite && session.user) session.setUser({ ...session.user, priceLetters: letters });
			dialogs.closeAlert();
			toast(best && goal !== null && goal >= best.price ? text.reached : canWrite && letters ? text.savedLetter : text.saved);
		} catch (ex) {
			// Ошибка остаётся у формы, а не исчезает тостом через две секунды
			error = t(ex instanceof ApiError ? ex.key : 'error.generic');
		} finally {
			busy = false;
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает окно в overlay.svelte.ts) -->
<div class="overlay overlay--alert" id="alert-modal" role="dialog" aria-modal="true" aria-labelledby="alert-modal-title" tabindex="-1" hidden bind:this={node} onclick={(e) => e.target === node && dialogs.closeAlert()}>
	<div class="alert-box">
		<button class="alert-box__close" type="button" data-close-alert aria-label={t('sheet.close')} onclick={() => dialogs.closeAlert()}><svg aria-hidden="true"><use href="#i-close" /></svg></button>
		<div class="alert-box__head">
			<div class="alert-box__icon"><svg aria-hidden="true"><use href="#i-bell" /></svg></div>
			<h2 class="alert-box__title" id="alert-modal-title">{text.title}</h2>
			<p class="alert-box__subtitle">{text.sub}</p>
		</div>
		<form class="alert-box__form" id="alert-form" aria-busy={busy} onsubmit={submit}>
			<div class="form-group">
				<label class="form-label" for="alert-target-price">{t('alert.targetLabel')}</label>
				<input class="form-input" id="alert-target-price" type="number" min="1" step="1" inputmode="numeric" enterkeyhint="done" required aria-describedby={best ? 'alert-now' : undefined} bind:value={target} />
				{#if best}<p class="alert-box__now" id="alert-now">{text.now.replace('{sum}', money(best.price))}</p>{/if}
			</div>
			{#if canWrite}
				<label class="letters-choice">
					<input type="checkbox" id="alert-letters" bind:checked={letters} />
					<span>{text.letter.replace('{email}', session.user!.email)}</span>
				</label>
			{/if}
			<p class="form-error" id="alert-error" role="alert" hidden={!error}>{error}</p>
			<button class={['btn btn--primary alert-box__submit', busy && 'is-busy']} type="submit" disabled={busy}>{t(busy ? 'alert.busy' : 'sheet.trackPrice')}</button>
		</form>
	</div>
</div>
