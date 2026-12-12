<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const { t } = useI18n();
</script>

<button class="topnav__btn" type="button" id="theme-toggle" title={t('theme.toggle')} aria-label={t('theme.toggle')}>
	<svg class="icon-theme icon-moon"><use href="#i-moon" /></svg>
	<svg class="icon-theme icon-sun"><use href="#i-sun" /></svg>
</button>
