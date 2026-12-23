<script lang="ts">
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	/* active — id открытой категории. Её ссылка ведёт на главную: повторное
	   нажатие снимает категорию, как в старой витрине */
	let { active = null }: { active?: string | null } = $props();

	const i18n = useI18n();
	const { t, tr } = i18n;
	const catalog = useCatalog();

	/* На телефоне кнопки листаются вбок, и выбранная могла стоять за краем:
	   подвигаем ленту так, чтобы она была видна. Страницу по вертикали не трогаем */
	let row = $state<HTMLElement>();
	$effect(() => {
		const id = active;
		if (!row || !id) return;
		const pill = row.querySelector<HTMLElement>(`[data-cat="${id}"]`);
		if (!pill || row.scrollWidth <= row.clientWidth) return;
		const left = pill.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
		const right = left + pill.offsetWidth;
		if (left < row.scrollLeft) row.scrollLeft = left - 16;
		else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth + 16;
	});
</script>

<div class="categories" id="categories" bind:this={row} role="group" aria-label={t('categories.aria')}>
	{#each catalog.refs.categories as c (c.id)}
		<a class={['pill', active === c.id && 'is-active']} href={active === c.id ? `/${i18n.lang}` : `/${i18n.lang}/category/${c.id}`} data-cat={c.id} aria-current={active === c.id ? 'page' : undefined}>
			<svg class="pill__icon" aria-hidden="true"><use href="#i-{c.glyph}" /></svg>{tr(c.label)}
		</a>
	{/each}
</div>
