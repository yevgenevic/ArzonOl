<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { SellerTexts } from '#lib/seller/texts.ts';
	import { helpTitle } from '#lib/seller/words.ts';
	import SellerIcon, { type SellerIconName } from './SellerIcon.svelte';

	/* Справка для продавцов: /cabinet?seller=help. next — куда дальше: заявка или свой кабинет */
	let { s, next }: { s: SellerTexts; next: { href: string; text: string } } = $props();
	const i18n = useI18n();
	const ICONS: SellerIconName[] = ['store', 'tag', 'camera', 'clock', 'ban'];
</script>

<div class="seller-help">
	<h1 class="seller__title">{helpTitle[i18n.lang]}</h1>
	<p class="seller__sub">{s.helpSub}</p>
	<ul>
		{#each s.help as [title, text], i (i)}
			<li><span class="seller-help__icon"><SellerIcon name={ICONS[i]} /></span><div><h2>{title}</h2><p>{text}</p></div></li>
		{/each}
	</ul>
	<a class="btn btn--primary" href={next.href}>{next.text}</a>
</div>
