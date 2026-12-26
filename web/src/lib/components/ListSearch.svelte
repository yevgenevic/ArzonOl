<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { listTexts } from '#lib/list/texts.ts';
	import Icon from './Icon.svelte';
	import ListFile from './ListFile.svelte';

	/* Кнопка файла в большой строке поиска. Пока над страницей держат файл, вся строка
	   становится местом, куда его отпустить */
	const i18n = useI18n();
	const x = $derived(listTexts[i18n.lang]);

	let button: ListFile;
	let dragging = $state(false);
	let over = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const hasFile = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;
	const inside = (e: DragEvent) => e.target instanceof Element && e.target.closest('.search__drop') !== null;

	function stop() {
		clearTimeout(timer);
		dragging = over = false;
	}

	/* dragover приходит, пока файл держат над страницей; замолчал — файл унесли.
	   Мимо строки файл не принимаем, но и открыть его вместо сайта браузеру не даём */
	function ondragover(e: DragEvent) {
		if (!hasFile(e) || !e.dataTransfer) return;
		e.preventDefault();
		dragging = true;
		over = inside(e);
		e.dataTransfer.dropEffect = over ? 'copy' : 'none';
		clearTimeout(timer);
		timer = setTimeout(stop, 700);
	}

	function ondrop(e: DragEvent) {
		if (!hasFile(e)) return;
		e.preventDefault();
		const files = inside(e) ? [...(e.dataTransfer?.files ?? [])] : [];
		stop();
		void button.open(files);
	}
</script>

<svelte:window ondragenter={ondragover} {ondragover} {ondrop} />

<ListFile bind:this={button} class="search__file" aria-label={x.button} title={x.buttonHint}><Icon name="upload" /></ListFile>
{#if dragging}
	<span class={['search__drop', over && 'is-over']}><Icon name="upload" />{over ? x.release : x.drop}</span>
{/if}
