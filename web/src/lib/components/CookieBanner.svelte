<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import { readStored, writeStored } from '#lib/storage.ts';

	const { t } = useI18n();

	let shown = $state(false);
	let hiding = $state(false);

	// Баннер не выскакивает в первую же секунду и не показывается ответившим
	onMount(() => {
		if (readStored<unknown>(['arzonol:cookies'], null)) return;
		const timer = setTimeout(() => (shown = true), 900);
		return () => clearTimeout(timer);
	});

	function answer(value: 'reject' | 'accept') {
		writeStored('arzonol:cookies', value);
		hiding = true;
		setTimeout(() => (shown = false), 180); // пока идёт анимация ухода
	}

	// Страницы о cookie ещё нет: ссылка-заглушка, как в старой витрине
	function placeholder(event: MouseEvent) {
		event.preventDefault();
		toast(t('demo.notice'));
	}
</script>

<div class={['cookie', hiding && 'is-hiding']} id="cookie" hidden={!shown}>
	<p class="cookie__text">
		<span>{t('cookie.text')}</span>
		<!-- svelte-ignore a11y_invalid_attribute -->
		<a href="#" onclick={placeholder}>{t('cookie.link')}</a>.
	</p>
	<div class="cookie__actions">
		<button class="cookie__btn" type="button" data-cookie="reject" onclick={() => answer('reject')}>{t('cookie.reject')}</button>
		<button class="cookie__btn" type="button" data-cookie="accept" onclick={() => answer('accept')}>{t('cookie.accept')}</button>
	</div>
</div>
