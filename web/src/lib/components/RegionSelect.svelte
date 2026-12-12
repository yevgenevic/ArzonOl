<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Region } from '#lib/types.ts';
	import Icon from './Icon.svelte';

	let { regions }: { regions: Region[] } = $props();

	const { t, tr } = useI18n();

	// Сохранённого региона может уже не быть в списке — тогда первый
	const current = $derived(regions.find((r) => r.id === region.id) ?? regions[0]);

	let open = $state(false);
	let wrap: HTMLElement;

	function choose(next: Region) {
		region.set(next.id);
		open = false;
		toast(`${t('region.prefix')} ${tr(next.name)}`);
	}
</script>

<!-- Клик мимо списка закрывает его -->
<svelte:document onclick={(e) => !wrap.contains(e.target as Node) && (open = false)} />

<div class="region-select" id="region-select-wrap" bind:this={wrap}>
	<button class="region-select__btn" type="button" id="region-btn" aria-haspopup="listbox" aria-expanded={open} onclick={() => (open = !open)}>
		<svg class="region-select__icon" aria-hidden="true"><use href="#i-map-pin" /></svg>
		<span id="region-current-label">{current ? tr(current.name) : ''}</span>
		<svg class="region-select__chevron" aria-hidden="true"><use href="#i-chevron-down" /></svg>
	</button>
	<div class="region-select__dropdown" id="region-dropdown" hidden={!open} role="listbox">
		{#each regions as r (r.id)}
			<button class={['region-opt', r.id === current?.id && 'is-active']} type="button" data-region={r.id} role="option" aria-selected={r.id === current?.id} onclick={() => choose(r)}>
				<span>{tr(r.name)}</span>
				{#if r.id === current?.id}<Icon name="check" />{/if}
			</button>
		{/each}
	</div>
</div>
