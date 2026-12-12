<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	/* active — id открытой категории. Её ссылка ведёт на главную: повторное
	   нажатие снимает категорию, как в старой витрине */
	let { active = null }: { active?: string | null } = $props();

	const i18n = useI18n();
	const { t, tr } = i18n;
	const catalog = useCatalog();
</script>

<div class="categories" id="categories" role="group" aria-label={t('categories.aria')}>
	{#each catalog.refs.categories as c (c.id)}
		<a class={['pill', active === c.id && 'is-active']} href={active === c.id ? `/${i18n.lang}` : `/${i18n.lang}/category/${c.id}`} data-cat={c.id} aria-current={active === c.id ? 'page' : undefined}>
			<span class="pill__icon" style="background:{c.icon}"></span>{tr(c.label)}
		</a>
	{/each}
</div>
