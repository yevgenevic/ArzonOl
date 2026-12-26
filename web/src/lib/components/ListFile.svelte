<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { shoppingList } from '#lib/state/list.svelte.ts';

	/* Кнопка «выбрать файл со списком». Прочитали или нет — ответ всегда на странице списка */
	let { children, ...rest }: { children: Snippet } & HTMLButtonAttributes = $props();

	const i18n = useI18n();
	let input = $state<HTMLInputElement>();

	/* .xls и .doc прочитать нельзя, но выбрать можно: человек узнает, как их сохранить,
	   а не будет гадать, почему файл серый */
	const ACCEPT =
		'.xlsx,.xls,.docx,.doc,.csv,.tsv,.txt,text/plain,text/csv,text/comma-separated-values,application/vnd.ms-excel,application/msword,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

	export async function open(files: ArrayLike<File> | null | undefined) {
		if (!files?.length) return;
		await shoppingList.open(files);
		if (!page.route.id?.endsWith('/list')) await goto(`/${i18n.lang}/list`);
	}

	async function pick(e: Event & { currentTarget: HTMLInputElement }) {
		const files = [...(e.currentTarget.files ?? [])];
		e.currentTarget.value = ''; // тот же файл можно выбрать снова
		await open(files);
	}
</script>

<button {...rest} type="button" aria-busy={shoppingList.busy} onclick={() => input?.click()}>{@render children()}</button>
<input type="file" accept={ACCEPT} hidden bind:this={input} onchange={pick} />
