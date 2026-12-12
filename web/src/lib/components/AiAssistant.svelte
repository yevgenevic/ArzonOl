<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { aiText, assistantProductAdvice, assistantReply, prompts, type ReplyContext } from '#lib/ai/assistant.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { assistant } from '#lib/state/assistant.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { readStored, writeStored } from '#lib/storage.ts';

	/* Кнопка и окно помощника — openAssistant, closeAssistant, resetAssistant,
	   submitAssistant, watchKeyboard и primeAssistantHint старой витрины */
	const i18n = useI18n();
	const { t } = i18n;
	const catalog = useCatalog();

	let panel = $state<HTMLElement>();
	let box = $state<HTMLElement>();
	let input = $state<HTMLInputElement>();
	let question = $state('');
	let hinting = $state(false);
	let openedByPointer = false;

	const product = $derived(assistant.productId ? catalog.products.find((p) => p.id === assistant.productId) ?? null : null);
	const list = $derived(prompts(i18n, Boolean(product)));

	function ctx(): ReplyContext {
		return {
			products: catalog.products,
			platforms: catalog.refs.platforms,
			regionOffset: catalog.refs.regions.find((r) => r.id === region.id)?.offset ?? 0,
			i18n
		};
	}

	function show() {
		assistant.setOpen(true);
		hinting = false;
		if (!assistant.messages.length) {
			assistant.say(aiText(i18n, 'hello'));
			// Карточка товара открыта — совет по нему нужен сразу, без вопроса
			if (product) assistant.say(assistantProductAdvice(product, ctx()));
		}
		// На телефоне фокус в поле поднимал клавиатуру и закрывал подсказки
		if (!(openedByPointer && matchMedia('(pointer: coarse)').matches)) void tick().then(() => input?.focus());
	}

	function hide() {
		assistant.setOpen(false);
	}

	function reset() {
		assistant.reset();
		assistant.say(aiText(i18n, 'hello'));
	}

	function ask(text: string) {
		if (!assistant.open) show();
		void assistant.ask(text, i18n.lang, (q) => assistantReply(q, ctx()), { offline: aiText(i18n, 'offline'), rateLimit: aiText(i18n, 'rateLimit') });
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		ask(question);
		question = '';
	}

	function openBundle() {
		hide();
		dialogs.openBundle();
	}

	// Новое сообщение и индикатор набора — прокрутка к низу
	$effect(() => {
		void assistant.messages;
		void assistant.busy;
		void tick().then(() => box && (box.scrollTop = box.scrollHeight));
	});

	onMount(() => {
		const pointer = () => (openedByPointer = true);
		const key = () => (openedByPointer = false);
		// Esc закрывает помощника раньше окон под ним
		const esc = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && assistant.open) {
				e.stopImmediatePropagation();
				hide();
			}
		};
		document.addEventListener('pointerdown', pointer, true);
		document.addEventListener('keydown', key, true);
		addEventListener('keydown', esc, true);

		/* Клавиатура телефона: iOS кладёт её поверх, поле уходило под неё.
		   Панели — высота, которую клавиатура отняла у видимой области */
		const vv = window.visualViewport;
		const update = () => {
			if (!vv || !panel) return;
			const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
			const kb = inset > 80; // меньше — это панель браузера, а не клавиатура
			panel.classList.toggle('is-kb', kb);
			panel.style.setProperty('--kb-inset', kb ? `${inset}px` : '0px');
			panel.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
		};
		vv?.addEventListener('resize', update);
		vv?.addEventListener('scroll', update);
		update();

		/* Подсказка у кнопки — один раз за браузер: иначе она превращается в баннер */
		let hintTimer: ReturnType<typeof setTimeout> | undefined;
		if (!readStored(['arzonol:ai-hinted'], false)) {
			writeStored('arzonol:ai-hinted', true);
			hintTimer = setTimeout(() => {
				hinting = true;
				hintTimer = setTimeout(() => (hinting = false), 6000);
			}, 2500);
		}
		return () => {
			document.removeEventListener('pointerdown', pointer, true);
			document.removeEventListener('keydown', key, true);
			removeEventListener('keydown', esc, true);
			vv?.removeEventListener('resize', update);
			vv?.removeEventListener('scroll', update);
			clearTimeout(hintTimer);
		};
	});
</script>

<button class={['ai-fab', hinting && 'is-hinting']} id="ai-assistant-toggle" type="button" aria-controls="ai-assistant" aria-expanded={assistant.open} aria-label={t('ai.open')} title={t('ai.open')} onclick={() => (assistant.open ? hide() : show())}>
	<span class="ai-fab__glyph" aria-hidden="true">
		<svg class="ai-fab__spark"><use href="#i-spark" /></svg>
		<svg class="ai-fab__close"><use href="#i-close" /></svg>
	</span>
	<span class="ai-fab__hint" id="ai-fab-hint">{aiText(i18n, 'hint')}</span>
</button>

<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role (разметка старой витрины: немодальная панель-диалог) -->
<aside class={['ai-assistant', assistant.open && 'is-open']} id="ai-assistant" role="dialog" aria-label={t('ai.panelTitle')} aria-hidden={!assistant.open} inert={!assistant.open} bind:this={panel}>
	<header class="ai-assistant__head">
		<span class="ai-assistant__avatar" aria-hidden="true"><svg><use href="#i-spark" /></svg></span>
		<div class="ai-assistant__id">
			<strong id="ai-assistant-title">{aiText(i18n, 'title')}</strong>
			<span class="ai-assistant__status" id="ai-assistant-status">{aiText(i18n, assistant.busy ? 'typing' : 'status')}</span>
		</div>
		<button class="ai-assistant__act" id="ai-assistant-reset" type="button" aria-label={t('ai.clear')} onclick={reset}><svg><use href="#i-trash" /></svg></button>
		<button class="ai-assistant__act" id="ai-assistant-close" type="button" aria-label={t('ai.close')} onclick={hide}><svg><use href="#i-close" /></svg></button>
	</header>

	<div class="ai-context" id="ai-assistant-context" hidden={!product}>
		{#if product}
			<img src={product.image} alt="" />
			<div class="ai-context__text">
				<strong>{product.brand} {i18n.tr(product.title)}</strong>
				<span>{aiText(i18n, 'contextHint')}</span>
			</div>
		{/if}
	</div>

	<div class="ai-assistant__messages" id="ai-assistant-messages" aria-live="polite" bind:this={box}>
		{#each assistant.messages as m, i (i)}
			<div class="ai-message ai-message--{m.type}">{m.text}</div>
		{/each}
		{#if assistant.busy}<div class="ai-typing" id="ai-typing"><span></span><span></span><span></span></div>{/if}
	</div>

	<button class="ai-assistant__bundle" type="button" id="ai-bundle-trigger" onclick={openBundle}>
		<svg><use href="#i-spark" /></svg>
		<span>{t('ai.bundleBuilder')}</span>
	</button>

	<div class="ai-assistant__prompts" id="ai-assistant-prompts">
		{#each list as item (item.text)}
			<button type="button" data-ai-prompt={item.text} onclick={() => ask(item.text)}>{item.label}</button>
		{/each}
	</div>

	<form class="ai-assistant__form" id="ai-assistant-form" onsubmit={submit}>
		<label class="visually-hidden" for="ai-assistant-input">{t('ai.question')}</label>
		<input id="ai-assistant-input" type="text" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder={aiText(i18n, 'placeholder')} bind:value={question} bind:this={input} />
		<button class="ai-assistant__send" type="submit" aria-label={t('ai.send')} disabled={assistant.busy}><svg><use href="#i-arrow-right" /></svg></button>
	</form>
</aside>
