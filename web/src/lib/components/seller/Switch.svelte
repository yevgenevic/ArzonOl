<script lang="ts">
	let { on, label, disabled = false, onToggle }: { on: boolean; label: string; disabled?: boolean; onToggle: () => void } = $props();
</script>

<button class="seller-switch" type="button" role="switch" aria-checked={on} aria-label={label} {disabled} onclick={onToggle}></button>
