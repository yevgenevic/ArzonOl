<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Region } from '#lib/types.ts';
	import Icon from './Icon.svelte';

	let { regions }: { regions: Region[] } = $props();

	const { tr } = useI18n();
	const current = $derived(regions.find((r) => r.id === 'tashkent') ?? regions[0]);
</script>

<div class="region-select" id="region-select-wrap">
	<button class="region-select__btn" type="button" id="region-btn" aria-haspopup="listbox" aria-expanded="false">
		<svg class="region-select__icon"><use href="#i-map-pin" /></svg>
		<span id="region-current-label">{current ? tr(current.name) : ''}</span>
		<svg class="region-select__chevron"><use href="#i-chevron-down" /></svg>
	</button>
	<div class="region-select__dropdown" id="region-dropdown" hidden role="listbox">
		{#each regions as r (r.id)}
			<button class={['region-opt', r.id === current?.id && 'is-active']} type="button" data-region={r.id} role="option" aria-selected={r.id === current?.id}>
				<span>{tr(r.name)}</span>
				{#if r.id === current?.id}<Icon name="check" />{/if}
			</button>
		{/each}
	</div>
</div>
