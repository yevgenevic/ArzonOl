<script lang="ts">
	import { shrinkPhoto } from '#lib/seller/input.ts';
	import type { SellerTexts } from '#lib/seller/texts.ts';

	/* Выбор фото. До отправки оно уменьшается прямо в браузере */
	let { s, label, photo = $bindable(), onError }: { s: SellerTexts; label: string; photo: string; onError: (text: string) => void } = $props();
	let busy = $state(false);

	async function pick(e: Event & { currentTarget: HTMLInputElement }) {
		const file = e.currentTarget.files?.[0];
		e.currentTarget.value = ''; // тот же файл можно выбрать снова
		if (!file) return;
		busy = true;
		onError('');
		try {
			photo = await shrinkPhoto(file);
		} catch {
			onError(s.error.photo);
		}
		busy = false;
	}
</script>

<div class="seller-field">
	<span id="seller-photo-label">{label}</span>
	<label class={['seller-photo', photo && 'has-photo']}>
		<input class="visually-hidden" type="file" accept="image/*" aria-labelledby="seller-photo-label" disabled={busy} onchange={pick} />
		{#if photo}<img src={photo} alt="" />{/if}
		<span class="seller-photo__text">
			{#if !photo}<svg class="seller-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>{/if}
			{photo ? s.photoChange : s.photoAdd}
		</span>
	</label>
</div>
