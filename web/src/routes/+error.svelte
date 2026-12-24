<script lang="ts">
	import ErrorView from '#lib/components/ErrorView.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const i18n = useI18n();
</script>

<!-- Сюда попадают адреса без языка и сбой каталога: шапке сайта нужны его данные,
     поэтому здесь только знак со ссылкой на главную -->
<a class="error-logo" href="/{i18n.lang}">
	<img src="/logo-turquoise.webp" alt="" width="40" height="40" />
	<span>Arzon<span class="brand-green">OL</span></span>
</a>
<ErrorView />
