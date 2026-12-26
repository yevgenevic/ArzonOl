<script lang="ts">
	import { page } from '$app/state';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { CONTACTS, contactLinks } from '#lib/contacts.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	const i18n = useI18n();
	const { t, tr } = i18n;
	const catalog = useCatalog();
	const home = $derived(`/${i18n.lang}`);
	// Полный футер — только на главной; на остальных экранах остаётся оговорка о ценах
	const compact = $derived(page.url.pathname !== home);
	const contacts = contactLinks(CONTACTS);
	// Только то, что есть на сайте: ссылок-заглушек в подвале не бывает
	const columns = $derived([
		{ title: t('footer.shop'), links: catalog.refs.categories.map((c) => ({ href: `${home}/category/${c.id}`, text: tr(c.label) })) },
		{
			title: t('footer.help'),
			links: [
				{ href: `${home}/constructor`, text: t('builder.title') },
				{ href: `${home}/calculator`, text: t('calculator.title') },
				{ href: `${home}/list`, text: t('list.title') },
				{ href: `${home}#how`, text: t('how.title') },
				{ href: `${home}#faq`, text: t('footer.faq') },
				{ href: `${home}#partners`, text: t('partners.title') },
				{ href: `${home}/cabinet?seller`, text: t('footer.seller') }
			]
		},
		...(contacts.length ? [{ title: t('footer.contacts'), links: contacts }] : [])
	]);
</script>

<footer class={['footer', compact && 'is-compact']}>
	{#if !compact}
		<div class={['footer__inner', contacts.length > 0 && 'has-contacts']}>
			<div>
				<div class="footer__mark">
					<img src="/logo-turquoise.webp" alt="ArzonOL" class="footer__logo-img" />
					<span>Arzon<span class="brand-green">OL</span></span>
				</div>
				<p class="footer__blurb">{t('footer.blurb')}</p>
			</div>
			{#each columns as column (column.title)}
				<div class="footer__col">
					<h3>{column.title}</h3>
					<ul>
						{#each column.links as link (link.href)}
							<li><a href={link.href}>{link.text}</a></li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{/if}

	<!-- Юридический дисклеймер агрегатора -->
	<div class="footer__disclaimer-box">
		<p class="footer__disclaimer-text">{t('footer.disclaimer')}</p>
	</div>

	<div class="footer__base">
		<span>© 2026 ArzonOL. <span>{t('footer.tagline')}</span></span>
		{#if compact}<a href="{home}#faq">{t('footer.faq')}</a><a href="{home}/cabinet?seller">{t('footer.seller')}</a>{/if}
		{#if catalog.refs.standalone}<a href="/admin?lang={i18n.lang}#analytics" data-sveltekit-reload>{t('cabinet.admin')}</a>{/if}
		<span>{t('footer.demo')}</span>
	</div>
</footer>
