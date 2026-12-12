<script lang="ts">
	import { ApiError } from '#lib/api.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestOffer } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* Подписка на снижение цены — #alert-modal старой витрины. Открывается поверх товара */
	const { t } = useI18n();
	const catalog = useCatalog();
	const overlay = createOverlay({ onEscape: () => dialogs.closeAlert() });

	let node = $state<HTMLElement>();
	let target = $state<number | null>(null);
	let contact = $state('');
	let busy = $state(false);
	let error = $state('');
	let productId = '';

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		const id = dialogs.alertFor;
		if (id) {
			// Пока окно уходит, оно уже не active: повторное открытие разворачивает его обратно
			if (overlay.active && productId === id) return;
			productId = id;
			// Нет в наличии — подсказать цель не от чего, человек назовёт её сам
			const best = bestOffer(catalog.products.find((p) => p.id === id));
			target = dialogs.takeAlertTarget() ?? (best ? Math.round(best.price * 0.9) : null);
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
			await session.track(productId, Number.isFinite(target) ? Math.trunc(target as number) : null, contact.trim());
			dialogs.closeAlert();
			toast(t('alert.success'));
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
			<h2 class="alert-box__title" id="alert-modal-title">{t('alert.title')}</h2>
			<p class="alert-box__subtitle">{t('alert.subtitle')}</p>
		</div>
		<form class="alert-box__form" id="alert-form" aria-busy={busy} onsubmit={submit}>
			<div class="form-group">
				<label class="form-label" for="alert-target-price">{t('alert.targetLabel')}</label>
				<input class="form-input" id="alert-target-price" type="number" min="1" step="1" inputmode="numeric" enterkeyhint="next" required bind:value={target} />
			</div>
			<div class="form-group">
				<label class="form-label" for="alert-contact">{t('alert.contactLabel')}</label>
				<input class="form-input" id="alert-contact" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder={t('alert.contactPlaceholder')} required bind:value={contact} />
			</div>
			<p class="form-error" id="alert-error" role="alert" hidden={!error}>{error}</p>
			<button class={['btn btn--primary alert-box__submit', busy && 'is-busy']} type="submit" disabled={busy}>{t(busy ? 'alert.busy' : 'alert.submit')}</button>
		</form>
	</div>
</div>
