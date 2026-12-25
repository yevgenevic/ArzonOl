<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { Builder } from '#lib/builder/builder.svelte.ts';
	import type { Stage } from '#lib/builder/stage.ts';
	import { builderTexts } from '#lib/builder/texts.ts';
	import { GHOSTS, packOf, type ThingId } from '#lib/builder/things.ts';
	import { brief, num } from '#lib/builder/words.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { lowestPrice } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { fill, glue } from '#lib/seller/words.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Counter from './Counter.svelte';
	import PlanView from './PlanView.svelte';
	import '#lib/styles/builder.css';

	/* Комната в 3D с подписями: сколько чего стоит в ней и на какую сумму */
	/* gentle — страница не про конструктор: на слабом устройстве 3D только по кнопке */
	let { builder, gentle = false }: { builder: Builder; gentle?: boolean } = $props();

	const i18n = useI18n();
	const { tr, money } = i18n;
	const x = $derived(builderTexts[i18n.lang]);

	let box: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let stage = $state.raw<Stage | null>(null);
	let look = $state<'plan' | 'ask' | 'live' | 'none'>('plan');
	let top = $state(false);
	let zoom = $state(1);

	const project = $derived(builder.project);
	const layout = $derived(builder.layout);
	const label = $derived(fill(x.drawing, { kind: x.kinds[project.kind], w: num(layout.w, i18n.lang), d: num(layout.d, i18n.lang) }));
	const ghosts = $derived(layout.spots.some((s) => s.id in GHOSTS));

	/* ---------- Подписи ---------- */

	const tags = $derived(builder.lines.flatMap((l) => (l.finish || !l.sum ? [] : [{ id: l.id as ThingId, pieces: l.count * packOf(l.id as ThingId), sum: l.sum }])).slice(0, 6));
	const labels: Record<string, HTMLElement> = {};
	let sizes: Record<string, [number, number]> = {};

	/* Подпись стоит над своей вещью. Кому не хватило места — ждёт поворота: дорогое важнее */
	function place() {
		if (!stage) return;
		const frame = box.getBoundingClientRect();
		const taken = [...box.querySelectorAll('[data-over]')].map((el) => {
			const r = el.getBoundingClientRect();
			return [r.left - frame.left - 6, r.top - frame.top - 6, r.right - frame.left + 6, r.bottom - frame.top + 6];
		});
		const at = stage.anchors(tags.map((t) => t.id));
		for (const { id } of tags) {
			const el = labels[id];
			const point = at.get(id);
			const [w, h] = sizes[id] ?? [0, 0];
			if (!el) continue;
			let shown = false;
			if (point && w) {
				const { x: px, y: py } = stage.project(point);
				const left = Math.min(frame.width - w - 8, Math.max(8, px - w / 2));
				const up = Math.min(frame.height - h - 8, Math.max(8, py - h - 10));
				shown = px > -20 && px < frame.width + 20 && py > -20 && py < frame.height + 20 && taken.every(([x0, y0, x1, y1]) => left > x1 || left + w < x0 || up > y1 || up + h < y0);
				if (shown) {
					taken.push([left - 5, up - 5, left + w + 5, up + h + 5]);
					el.style.transform = `translate(${Math.round(left)}px, ${Math.round(up)}px)`;
				}
			}
			el.classList.toggle('is-shown', shown);
			el.inert = !shown;
		}
	}

	$effect(() => {
		void [tags, x, builder.selected, stage];
		tick().then(() => {
			sizes = Object.fromEntries(tags.map(({ id }) => [id, [labels[id]?.offsetWidth ?? 0, labels[id]?.offsetHeight ?? 0]]));
			place();
		});
	});

	/* ---------- 3D ---------- */

	let gone = false;
	async function start() {
		try {
			const { Stage } = await import('#lib/builder/stage.ts');
			// Сборка комнаты занимает доли секунды: ждём, пока страница свободна
			await new Promise<void>((ready) => ('requestIdleCallback' in window ? requestIdleCallback(() => ready(), { timeout: 1500 }) : setTimeout(ready, 60)));
			if (gone) return;
			stage = new Stage(canvas, {
				pick: (id) => (builder.selected = id === builder.selected ? null : id),
				hover: (id) => (builder.hovered = id),
				frame: place
			});
			look = 'live';
		} catch {
			if (!gone) look = 'none'; // нет WebGL или связь прервалась: остаётся план
		}
	}

	/* Без видеокарты комнату рисовал бы процессор, и вся страница шла бы рывками. Тем, кто
	   бережёт трафик, лишние 140 КБ тоже ни к чему */
	function heavy(): boolean {
		if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return true;
		const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
		if (!gl) return true;
		// Не каждый браузер сам признаётся, что рисует без видеокарты: смотрим ещё и на имя
		const info = gl.getExtension('WEBGL_debug_renderer_info');
		const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
		gl.getExtension('WEBGL_lose_context')?.loseContext();
		return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
	}

	onMount(() => {
		// Тяжёлый код грузим, когда до комнаты почти долистали
		const near = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				near.disconnect();
				if (gentle && heavy()) look = 'ask';
				else void start();
			},
			{ rootMargin: '300px' }
		);
		near.observe(box);
		return () => {
			gone = true;
			near.disconnect();
			stage?.destroy();
		};
	});

	$effect(() => stage?.show({ kind: project.kind, layout, floor: project.floor, walls: project.walls }));
	$effect(() => stage?.select(builder.selected, builder.hovered));
	$effect(() => {
		const live = stage;
		if (!live) return;
		const watch = new ResizeObserver(() => live.resize(box.clientWidth, box.clientHeight));
		watch.observe(box);
		return () => watch.disconnect();
	});

	function closer(factor: number) {
		stage?.zoomBy(factor);
		zoom = stage?.zoomed ?? 1;
	}
	function flip() {
		top = !top;
		zoom = 1;
		stage?.setTop(top);
	}

	/* ---------- Карточка выбранной вещи ---------- */

	const picked = $derived(builder.selected ? builder.lines.find((l) => l.id === builder.selected && !l.finish) : undefined);
	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<div class="stage">
	<div class={['stage__box', `is-${look}`]} bind:this={box} data-look={look}>
		<PlanView {layout} floor={project.floor} {label} />
		<canvas bind:this={canvas} aria-hidden="true"></canvas>

		{#if look === 'live'}
			<div class="stage__tags">
				{#each tags as { id, pieces, sum } (id)}
					<button class={['stage__tag', (builder.selected === id || builder.hovered === id) && 'is-on']} type="button" data-tag={id} {@attach (el: HTMLElement) => ((labels[id] = el), () => delete labels[id])} aria-pressed={builder.selected === id} onclick={() => (builder.selected = builder.selected === id ? null : id)}>
						<span>{x.names[id]}</span>
						<b>{pieces > 1 ? `${fill(x.piece, { n: pieces })} · ` : ''}{brief(sum, i18n.lang)}</b>
					</button>
				{/each}
			</div>
		{/if}

		{#if look === 'ask'}<button class="stage__ask" type="button" onclick={() => ((look = 'plan'), start())}>{x.show}</button>{/if}

		<p class="stage__dims" data-over><b>{fill(x.dims, { w: num(layout.w, i18n.lang), d: num(layout.d, i18n.lang) })}</b><span>{fill(x.area, { n: num(builder.area, i18n.lang, 0) })}</span></p>

		{#if look === 'live'}
			<div class="stage__tools" data-over>
				<button type="button" class="stage__flip" aria-label={top ? x.threeD : x.top} title={top ? x.threeD : x.top} onclick={flip}>{top ? '3D' : '2D'}</button>
				<button type="button" class="stage__left" aria-label={x.left} title={x.left} onclick={() => stage?.turn(Math.PI / 4)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5M4.6 10a8 8 0 1 1-.4 4.5" /></svg></button>
				<button type="button" aria-label={x.right} title={x.right} onclick={() => stage?.turn(-Math.PI / 4)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5v5h-5M19.4 10a8 8 0 1 0 .4 4.5" /></svg></button>
				<button type="button" class="stage__zoom" aria-label={x.nearer} title={x.nearer} disabled={zoom >= 3} onclick={() => closer(1.35)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
				<button type="button" class="stage__zoom" aria-label={x.farther} title={x.farther} disabled={zoom <= 1} onclick={() => closer(1 / 1.35)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg></button>
			</div>
		{/if}

		{#if picked}
			{@const price = lowestPrice(picked.product)}
			<div class="stage__card" data-over data-picked={picked.id}>
				<a class="stage__photo" href={productPath(picked.product, i18n.lang)} tabindex="-1" aria-hidden="true" onclick={(e) => open(picked.product, e)}><img src={picked.product.image} srcset={photoSet(picked.product.image)} sizes="64px" alt="" /></a>
				<p class="stage__name">
					<a href={productPath(picked.product, i18n.lang)} onclick={(e) => open(picked.product, e)}>{glue(tr(picked.product.title))}</a>
					{#if price}<small>{fill(x.each, { sum: money(price) })}</small>{/if}
				</p>
				<button class="stage__close" type="button" aria-label={x.close} onclick={() => (builder.selected = null)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
				<div class="stage__count">
					<Counter {builder} id={picked.id as ThingId} count={picked.count} />
					<b>{money(picked.sum ?? 0)}</b>
				</div>
			</div>
		{/if}
	</div>
	<p class="stage__hint">{[look === 'none' ? x.flatOnly : look === 'ask' ? '' : x.hint, ghosts ? x.grey : ''].filter(Boolean).join('. ')}</p>
</div>
