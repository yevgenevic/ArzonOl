<script lang="ts">
	// Шрифты со своего сайта, а не с Google: без внешних запросов и чужих задержек.
	// Каждый вес разбит по алфавитам: браузер грузит только нужные (кириллица, латиница)
	import '@fontsource/golos-text/400.css';
	import '@fontsource/golos-text/500.css';
	import '@fontsource/golos-text/600.css';
	import '@fontsource/golos-text/700.css';
	import '@fontsource/sofia-sans-extra-condensed/700.css';
	import '@fontsource/sofia-sans-extra-condensed/800.css';
	import '../app.css';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createTranslator } from '#lib/i18n/index.ts';
	import { provideI18n } from '#lib/i18n/context.svelte.ts';
	import { swapLang } from '#lib/i18n/detect.ts';
	import { migrateStoredLang } from '#lib/i18n/remember.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const translator = $derived(createTranslator(data.lang, data.dict));
	provideI18n(() => translator);

	// Сервер уже поставил <html lang>; после переключения языка обновляем сами
	$effect(() => {
		document.documentElement.lang = data.lang;
	});

	onMount(() => {
		// Скрипты ожили: по этой пометке тесты ждут, пока страница станет живой
		document.documentElement.dataset.hydrated = '';
		if (!page.params.lang) return;
		const saved = migrateStoredLang(data.lang);
		if (saved) goto(swapLang(page.url, saved), { replace: true });
	});
</script>

{@render children()}
