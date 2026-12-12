<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const i18n = useI18n();
	const { t } = i18n;
	// Полный футер — только на главной; на остальных экранах остаётся оговорка о ценах
	const compact = $derived(page.url.pathname !== `/${i18n.lang}`);
</script>

<footer class={['footer', compact && 'is-compact']}>
	<div class="footer__inner">
		<div>
			<div class="footer__mark">
				<img src="/assets/img/logo.png" alt="ArzonOL" class="footer__logo-img" />
				<span>Arzon<span class="brand-green">OL</span></span>
			</div>
			<p class="footer__blurb">{t('footer.blurb')}</p>
		</div>
	</div>

	<!-- Юридический дисклеймер агрегатора -->
	<div class="footer__disclaimer-box">
		<p class="footer__disclaimer-text">{t('footer.disclaimer')}</p>
	</div>

	<div class="footer__base">
		<span>© 2026 ArzonOL. <span>{t('footer.tagline')}</span></span>
		<span>{t('footer.demo')}</span>
	</div>
</footer>
