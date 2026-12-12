<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const { t } = useI18n();
</script>

<svelte:head><title>ArzonOL</title></svelte:head>

<!-- Пустой экран без объяснения хуже: тот же блок, что у старой витрины -->
<div class="boot-error" id="boot-error">
	<p>{t('boot.error')}</p>
	<code id="boot-error-detail">{page.status} {page.error?.message}</code>
	<button class="btn btn--primary" id="boot-retry" type="button" onclick={() => location.reload()}>{t('boot.retry')}</button>
	<p>{t('boot.hint')}</p>
</div>
