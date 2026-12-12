<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { theme } from '#lib/state/theme.svelte.ts';

	const { t } = useI18n();
</script>

<!-- Какой значок виден — решает CSS по атрибуту data-theme у <html> -->
<button class="topnav__btn" type="button" id="theme-toggle" title={t('theme.toggle')} aria-label={t('theme.toggle')} onclick={theme.toggle}>
	<svg class="icon-theme icon-moon" aria-hidden="true"><use href="#i-moon" /></svg>
	<svg class="icon-theme icon-sun" aria-hidden="true"><use href="#i-sun" /></svg>
</button>
