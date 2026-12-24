<script lang="ts">
	// Шрифты со своего сайта, а не с Google: без внешних запросов и чужих задержек.
	// Файл один на все веса и разбит по алфавитам: браузер грузит только нужные
	import '@fontsource-variable/geologica';
	import '../app.css';
	import '#lib/styles/theme.css';
	import '#lib/styles/phone.css';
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
		/* iPhone: если повернуть телефон, едва закрыв клавиатуру, Safari оставлял странице
		   высоту 340px, и нижнее меню висело посреди экрана до закрытия вкладки. На время
		   поворота настройка клавиатуры снимается, и высота считается заново. Совсем без неё
		   нельзя: после клавиатуры шапка и кнопки покупки застревали не на своих местах */
		const viewport = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
		if (viewport && CSS.supports('-webkit-touch-callout', 'none')) {
			const full = viewport.content;
			const field = 'input, textarea, select';
			addEventListener('orientationchange', () => {
				if (!document.activeElement?.matches(field)) viewport.content = full.replace(', interactive-widget=resizes-content', '');
			});
			addEventListener('focusin', () => (viewport.content = full));
		}
		if (!page.params.lang) return;
		const saved = migrateStoredLang(data.lang);
		if (saved) goto(swapLang(page.url, saved), { replace: true });
	});
</script>

{@render children()}
