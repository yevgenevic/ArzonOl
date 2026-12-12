<script lang="ts">
	import LangSwitch from '#lib/components/LangSwitch.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<LangSwitch />
{@render children()}
