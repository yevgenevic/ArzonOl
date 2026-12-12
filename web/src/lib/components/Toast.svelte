<script lang="ts">
	import { holdToast, toasts } from '#lib/state/toast.svelte.ts';
</script>

<svelte:document onvisibilitychange={() => holdToast('hidden', document.hidden)} />

<div
	class={['toast', toasts.open && 'is-open']}
	id="toast"
	role="status"
	aria-live="polite"
	onpointerenter={(e) => e.pointerType === 'mouse' && holdToast('hover', true)}
	onpointerleave={() => holdToast('hover', false)}
	onfocusin={() => holdToast('focus', true)}
	onfocusout={() => holdToast('focus', false)}
>
	{toasts.message}
</div>
