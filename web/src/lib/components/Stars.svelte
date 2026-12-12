<script lang="ts">
	let { rating }: { rating: number } = $props();
	const full = $derived(Math.round(rating));
</script>

<span class="stars" aria-hidden="true">{#each [1, 2, 3, 4, 5] as n (n)}<svg class={n <= full ? '' : 'is-empty'} aria-hidden="true"><use href="#i-star" /></svg>{/each}</span>
