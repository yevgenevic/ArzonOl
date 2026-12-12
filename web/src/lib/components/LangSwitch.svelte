<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { LANGS, type Lang } from '#lib/i18n/index.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { swapLang } from '#lib/i18n/detect.ts';
	import { rememberLang } from '#lib/i18n/remember.ts';

	const i18n = useI18n();

	// На телефоне три кнопки не помещаются в шапку, поэтому там показывается одна:
	// подписана текущим языком, а ведёт на следующий по кругу
	const current = $derived(LANGS.find((l) => l.id === i18n.lang) ?? LANGS[0]);
	const next = $derived(LANGS[(LANGS.indexOf(current) + 1) % LANGS.length]);

	function choose(lang: Lang) {
		if (lang === i18n.lang) return;
		rememberLang(lang);
		goto(swapLang(page.url, lang), { reset: false });
	}
</script>

<div class="lang" id="lang" role="group" aria-label={i18n.t('lang.aria')}>
	{#each LANGS as l (l.id)}
		<button
			class={['lang__btn', l.id === i18n.lang && 'is-active']}
			type="button"
			data-lang={l.id}
			title={l.name}
			aria-pressed={l.id === i18n.lang}
			onclick={() => choose(l.id)}>{l.label}</button
		>
	{/each}
	<button
		class="lang__cycle"
		type="button"
		data-lang={next.id}
		title={next.name}
		aria-label={next.name}
		onclick={() => choose(next.id)}>{current.label}</button
	>
</div>
