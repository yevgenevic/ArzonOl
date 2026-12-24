<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { TILES, tilePhoto } from '#lib/catalog/home.ts';
	import { createSearch } from '#lib/catalog/search.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';

	const i18n = useI18n();
	const { t, tr, plural } = i18n;
	const catalog = useCatalog();
	const engine = $derived(createSearch(catalog.products, catalog.refs.categories));

	/* Подраздел, в котором сейчас пусто, не показываем: ссылка привела бы в пустой поиск */
	const tiles = $derived(
		catalog.refs.categories.map((category) => ({
			category,
			count: catalog.products.filter((p) => p.cat === category.id).length,
			photo: tilePhoto(category.id, catalog.products),
			links: (TILES[category.id]?.links ?? []).filter(({ q }) => catalog.products.some((p) => engine.match(p, tr(q))))
		}))
	);
</script>

<!-- Категории: плитка целиком ведёт в раздел, строки внутри — сразу к товару -->
<section class="tiles" id="cats" aria-labelledby="cats-title">
	<h2 class="section__title" id="cats-title">{t('cats.title')}</h2>
	<div class="tiles__grid" id="cats-grid">
		{#each tiles as { category, count, photo, links } (category.id)}
			{@const href = `/${i18n.lang}/category/${category.id}`}
			<div class="tile">
				<h3 class="tile__name"><a class="tile__main" {href} data-cat={category.id}>{tr(category.label)}</a></h3>
				<p class="tile__count">{count} {plural('count', count)}</p>
				<ul class="tile__links">
					{#each links as { label, q } (label.ru)}
						<li><a href="/{i18n.lang}/search?q={encodeURIComponent(tr(q))}">{tr(label)}</a></li>
					{/each}
					<li class="tile__all" aria-hidden="true">{t('cats.all')}</li>
				</ul>
				{#if photo}<div class="tile__photo"><img src={photo} srcset={photoSet(photo)} sizes="184px" alt="" loading="lazy" /></div>{/if}
			</div>
		{/each}
	</div>
</section>
