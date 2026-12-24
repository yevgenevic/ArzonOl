<script lang="ts">
	import { onMount } from 'svelte';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { FAQ } from '#lib/home/faq.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { assistant } from '#lib/state/assistant.svelte.ts';
	import Icon from './Icon.svelte';

	const i18n = useI18n();
	const catalog = useCatalog();
	const text = $derived(FAQ[i18n.lang]);
	const half = $derived(Math.ceil(text.items.length / 2));

	/* На широком экране колонки две и в каждой открыт первый ответ: низ у них вровень.
	   В одной колонке открытый посреди списка ответ лишний */
	let single = $state(false);
	onMount(() => {
		single = matchMedia('(max-width: 960px)').matches;
	});

	function ask(e: MouseEvent) {
		// Касанием — без фокуса в поле, как и у кнопки помощника
		assistant.setOpen(true, e.detail > 0 && matchMedia('(pointer: coarse)').matches);
	}
</script>

<section class="faq" id="faq" aria-labelledby="faq-title">
	<h2 class="section__title" id="faq-title">{i18n.t('footer.faq')}</h2>
	<div class="faq__cols">
		{#each [text.items.slice(0, half), text.items.slice(half)] as items, c (c)}
			<!-- details с общим name: в колонке открыт один ответ, работает и без JavaScript -->
			<div class="faq__list">
				{#each items as item, i (i)}
					<details class="faq__item" name="faq-{c}" open={i === 0 && !(c > 0 && single)}>
						<summary class="faq__q"><span>{item.q}</span><Icon name="chevron-down" /></summary>
						<p class="faq__a">{item.a}{#if item.demo && catalog.refs.demo}{` ${item.demo}`}{/if}{#if item.mail && catalog.refs.passwordReset}{` ${item.mail}`}{/if}</p>
					</details>
				{/each}
			</div>
		{/each}
	</div>
	<div class="faq__ask">
		<Icon name="spark" />
		<p><b>{text.askTitle}</b> {text.askText}</p>
		<button class="btn btn--primary" type="button" id="faq-ask" onclick={ask}>{text.ask}</button>
	</div>
</section>
