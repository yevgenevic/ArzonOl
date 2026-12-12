<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	const i18n = useI18n();
	const { t } = i18n;
	// Полный футер — только на главной; на остальных экранах остаётся оговорка о ценах
	const compact = $derived(page.url.pathname !== `/${i18n.lang}`);

	function placeholder(event: MouseEvent) {
		event.preventDefault();
		toast(t('demo.notice'));
	}

	// Разделы пока не существуют: ссылки-заглушки, как в старой витрине
	const columns = [
		{ title: 'footer.shop', links: ['selections', 'brands', 'new', 'sale'] },
		{ title: 'footer.help', links: ['delivery', 'returns', 'tracking', 'support'] },
		{ title: 'footer.company', links: ['about', 'jobs', 'press', 'partners'] }
	];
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
		{#each columns as column (column.title)}
			<div class="footer__col">
				<h3>{t(column.title)}</h3>
				<ul>
					{#each column.links as link (link)}
						<!-- svelte-ignore a11y_invalid_attribute -->
						<li><a href="#" onclick={placeholder}>{t(`footer.link.${link}`)}</a></li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>

	<!-- Юридический дисклеймер агрегатора -->
	<div class="footer__disclaimer-box">
		<p class="footer__disclaimer-text">{t('footer.disclaimer')}</p>
	</div>

	<div class="footer__base">
		<span>© 2026 ArzonOL — <span>{t('footer.tagline')}</span></span>
		<span>{t('footer.legal')}</span>
	</div>
</footer>
