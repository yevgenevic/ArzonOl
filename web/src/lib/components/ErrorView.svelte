<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const i18n = useI18n();
	const { t } = i18n;
</script>

<svelte:head><title>{page.status === 404 ? t('notFound.title') : 'ArzonOL'}</title></svelte:head>

{#if page.status === 404}
	<!-- Страницы нет: повторять нечего, показываем дорогу на главную -->
	<div class="boot-error" id="not-found">
		<h1>{t('notFound.title')}</h1>
		<p>{t('notFound.text')}</p>
		<a class="btn btn--primary" href="/{i18n.lang}">{t('notFound.home')}</a>
	</div>
{:else}
	<!-- Пустой экран без объяснения хуже: тот же блок, что у старой витрины -->
	<div class="boot-error" id="boot-error">
		<p>{t('boot.error')}</p>
		<code id="boot-error-detail">{page.status} {page.error?.message}</code>
		<button class="btn btn--primary" id="boot-retry" type="button" onclick={() => location.reload()}>{t('boot.retry')}</button>
		<p>{t('boot.hint')}</p>
	</div>
{/if}
