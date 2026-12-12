<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import Icon from './Icon.svelte';

	const i18n = useI18n();
	const { t, tr, plural } = i18n;
	const catalog = useCatalog();
</script>

<!-- Три категории: точка входа в каталог. Указатель строками: название крупно,
     сколько товаров и что внутри — справа -->
<section class="cats" id="cats" aria-labelledby="cats-title">
	<div class="cats__head">
		<h2 class="cats__title" id="cats-title">{t('cats.title')}</h2>
		<p class="cats__sub">{t('cats.sub')}</p>
	</div>
	<div class="cats__grid" id="cats-grid">
		{#each catalog.refs.categories as c (c.id)}
			{@const count = catalog.products.filter((p) => p.cat === c.id).length}
			<a class="cat" href="/{i18n.lang}/category/{c.id}" data-cat={c.id} style="--cat:{c.icon}">
				<span class="cat__blob" aria-hidden="true"></span>
				<span class="cat__icon"><Icon name={c.glyph} /></span>
				<span class="cat__name">{tr(c.label)}</span>
				<span class="cat__meta"><span class="cat__count">{count} {plural('count', count)}</span><span class="cat__hint">{tr(c.hint)}</span></span>
			</a>
		{/each}
	</div>
</section>
