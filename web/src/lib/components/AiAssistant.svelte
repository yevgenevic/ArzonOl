<script lang="ts">
	import { onMount } from 'svelte';
	import { aiText } from '#lib/ai/assistant.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { assistant } from '#lib/state/assistant.svelte.ts';
	import { readStored, writeStored } from '#lib/storage.ts';
	import Lazy from './Lazy.svelte';

	/* Кнопка помощника. Само окно (AiPanel) грузится при первом открытии:
	   гостю, который им не пользуется, его код не нужен */
	const i18n = useI18n();
	const { t } = i18n;
	let hinting = $state(false);

	function toggle(e: MouseEvent) {
		hinting = false;
		// Касанием — фокус в поле не ставим: клавиатура телефона закрыла бы подсказки
		assistant.setOpen(!assistant.open, e.detail > 0 && matchMedia('(pointer: coarse)').matches);
	}

	/* Подсказка у кнопки — один раз за браузер: иначе она превращается в баннер */
	onMount(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		if (!readStored(['arzonol:ai-hinted'], false)) {
			writeStored('arzonol:ai-hinted', true);
			timer = setTimeout(() => {
				hinting = true;
				timer = setTimeout(() => (hinting = false), 6000);
			}, 2500);
		}
		return () => clearTimeout(timer);
	});

	/* Кнопка висит над содержимым и закрывала цены в карточках. Пока страницу
	   листают вниз, она уходит; при прокрутке вверх и у самого верха возвращается.
	   Открытый помощник и кнопка в фокусе не прячутся */
	let tucked = $state(false);
	let button = $state<HTMLButtonElement>();
	onMount(() => {
		let last = scrollY;
		function onScroll() {
			const y = scrollY;
			const delta = y - last;
			if (Math.abs(delta) < 8) return;
			last = y;
			const keep = assistant.open || hinting || document.activeElement === button;
			tucked = !keep && delta > 0 && y > 160;
		}
		addEventListener('scroll', onScroll, { passive: true });
		return () => removeEventListener('scroll', onScroll);
	});
</script>

<button bind:this={button} class={['ai-fab', hinting && 'is-hinting', tucked && !assistant.open && 'is-tucked']} id="ai-assistant-toggle" type="button" aria-controls="ai-assistant" aria-expanded={assistant.open} aria-label={t('ai.open')} title={t('ai.open')} onclick={toggle}>
	<span class="ai-fab__glyph" aria-hidden="true">
		<svg class="ai-fab__spark" aria-hidden="true"><use href="#i-spark" /></svg>
		<svg class="ai-fab__close" aria-hidden="true"><use href="#i-close" /></svg>
	</span>
	<span class="ai-fab__hint" id="ai-fab-hint">{aiText(i18n, 'hint')}</span>
</button>

<Lazy load={() => import('./AiPanel.svelte')} when={assistant.open} />
