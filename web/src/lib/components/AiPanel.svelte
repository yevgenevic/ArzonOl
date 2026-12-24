<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { aiText, assistantProductAdvice, assistantReply, prompts, type ReplyContext } from '#lib/ai/assistant.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { assistant } from '#lib/state/assistant.svelte.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';

	/* Окно помощника — openAssistant, closeAssistant, resetAssistant,
	   submitAssistant и watchKeyboard старой витрины. Грузится при первом открытии */
	const i18n = useI18n();
	const { t } = i18n;
	const catalog = useCatalog();

	let panel = $state<HTMLElement>();
	let box = $state<HTMLElement>();
	let input = $state<HTMLInputElement>();
	let question = $state('');
	/* Окно монтируется уже открытым: класс is-open — кадром позже, иначе нет перехода */
	let ready = $state(false);
	/* Клавиатура закрыла низ экрана; над ней почти нет места (телефон набок) */
	let kb = $state(false);
	let tight = $state(false);
	let boxHeight = $state(0);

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

	/* Каждое открытие: приветствие в пустом разговоре и фокус в поле */
	$effect(() => {
		if (!assistant.open || !ready) return;
		untrack(() => {
			if (!assistant.messages.length) {
				assistant.say(aiText(i18n, 'hello'));
				// Карточка товара открыта — совет по нему нужен сразу, без вопроса
				if (product) assistant.say(assistantProductAdvice(product, ctx()));
			}
			// На телефоне фокус в поле поднимал клавиатуру и закрывал подсказки
			if (!assistant.byTouch) void tick().then(() => input?.focus());
		});
	});

	function hide() {
		assistant.setOpen(false);
	}

	function reset() {
		assistant.reset();
		assistant.say(aiText(i18n, 'hello'));
	}

	function ask(text: string) {
		void assistant.ask(text, i18n.lang, (q) => assistantReply(q, ctx()), { offline: aiText(i18n, 'offline'), rateLimit: aiText(i18n, 'rateLimit') });
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		ask(question);
		question = '';
		// Над клавиатурой видно одно поле: убираем её, чтобы показать ответ
		if (tight) input?.blur();
	}

	function openBundle() {
		hide();
		dialogs.openBundle();
	}

	// Новое сообщение и индикатор набора — прокрутка к низу. Высота ленты тоже:
	// под клавиатурой набок её нет, а после поворота ответ оказывался обрезан
	$effect(() => {
		void assistant.messages;
		void assistant.busy;
		void boxHeight;
		void tick().then(() => box && (box.scrollTop = box.scrollHeight));
	});

	onMount(() => {
		void panel?.offsetWidth;
		const frame = requestAnimationFrame(() => (ready = true));
		// Esc закрывает помощника раньше окон под ним
		const esc = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && assistant.open) {
				e.stopImmediatePropagation();
				hide();
			}
		};
		addEventListener('keydown', esc, true);

		/* Клавиатура телефона: iOS кладёт её поверх, поле уходило под неё.
		   Панели — высота, которую клавиатура отняла у видимой области */
		const vv = window.visualViewport;
		const update = () => {
			if (!vv || !panel) return;
			// Клавиатура есть, только пока курсор в поле: после быстрого поворота
			// Safari продолжает сообщать урезанную высоту
			const typing = document.activeElement === input;
			const visible = vv.height * vv.scale; // щипок уменьшает height, а не место на экране
			const taken = window.innerHeight - visible;
			// Safari ещё и сдвигает страницу к полю: сдвиг вычитается из отступа снизу,
			// но не из признака клавиатуры, иначе шапка окна уходила за верхний край
			const inset = Math.max(0, Math.round(taken - vv.offsetTop));
			kb = typing && taken > 80; // меньше — это панель браузера, а не клавиатура
			tight = typing && visible < 200;
			panel.style.setProperty('--kb-inset', kb ? `${inset}px` : '0px');
			panel.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
		};
		vv?.addEventListener('resize', update);
		vv?.addEventListener('scroll', update);
		update();

		return () => {
			cancelAnimationFrame(frame);
			removeEventListener('keydown', esc, true);
			vv?.removeEventListener('resize', update);
			vv?.removeEventListener('scroll', update);
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role (разметка старой витрины: немодальная панель-диалог) -->
<aside class={['ai-assistant', assistant.open && ready && 'is-open', kb && 'is-kb', tight && 'is-tight']} id="ai-assistant" role="dialog" aria-label={t('ai.panelTitle')} aria-hidden={!assistant.open} inert={!assistant.open} bind:this={panel}>
	<header class="ai-assistant__head">
		<span class="ai-assistant__avatar" aria-hidden="true"><svg aria-hidden="true"><use href="#i-spark" /></svg></span>
		<div class="ai-assistant__id">
			<strong id="ai-assistant-title">{aiText(i18n, 'title')}</strong>
			<span class="ai-assistant__status" id="ai-assistant-status">{aiText(i18n, assistant.busy ? 'typing' : 'status')}</span>
		</div>
		<button class="ai-assistant__act" id="ai-assistant-reset" type="button" aria-label={t('ai.clear')} onclick={reset}><svg aria-hidden="true"><use href="#i-trash" /></svg></button>
		<button class="ai-assistant__act" id="ai-assistant-close" type="button" aria-label={t('ai.close')} onclick={hide}><svg aria-hidden="true"><use href="#i-close" /></svg></button>
	</header>

	<div class="ai-context" id="ai-assistant-context" hidden={!product}>
		{#if product}
			<img src={product.image} srcset={photoSet(product.image)} sizes="64px" alt="" />
			<div class="ai-context__text">
				<strong>{product.brand} {i18n.tr(product.title)}</strong>
				<span>{aiText(i18n, 'contextHint')}</span>
			</div>
		{/if}
	</div>

	<div class="ai-assistant__messages" id="ai-assistant-messages" aria-live="polite" bind:this={box} bind:clientHeight={boxHeight}>
		{#each assistant.messages as m, i (i)}
			<div class="ai-message ai-message--{m.type}">{m.text}</div>
		{/each}
		{#if assistant.busy}<div class="ai-typing" id="ai-typing"><span></span><span></span><span></span></div>{/if}
	</div>

	<button class="ai-assistant__bundle" type="button" id="ai-bundle-trigger" onclick={openBundle}>
		<svg aria-hidden="true"><use href="#i-spark" /></svg>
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
		<button class="ai-assistant__send" type="submit" aria-label={t('ai.send')} disabled={assistant.busy}><svg aria-hidden="true"><use href="#i-arrow-right" /></svg></button>
	</form>
</aside>
