<script lang="ts">
	import type { Builder } from '#lib/builder/builder.svelte.ts';
	import { KINDS } from '#lib/builder/layout.ts';
	import { builderTexts } from '#lib/builder/texts.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';

	let { builder }: { builder: Builder } = $props();
	const i18n = useI18n();
	const x = $derived(builderTexts[i18n.lang]);
</script>

<div class="kinds" role="group" aria-label={x.objects}>
	{#each KINDS as kind (kind)}
		<button type="button" aria-pressed={builder.project.kind === kind} data-object={kind} onclick={() => builder.project.kind !== kind && builder.kind(kind)}>{x.kinds[kind]}</button>
	{/each}
</div>
