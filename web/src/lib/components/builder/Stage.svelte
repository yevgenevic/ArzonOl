<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { Builder } from '#lib/builder/builder.svelte.ts';
	import type { BuyLine } from '#lib/builder/plan.ts';
	import type { Stage } from '#lib/builder/stage.ts';
	import { builderTexts } from '#lib/builder/texts.ts';
	import { GHOSTS, type ThingId } from '#lib/builder/things.ts';
	import { brief, num, priceFor } from '#lib/builder/words.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { lowestPrice } from '#lib/catalog/prices.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { fill, glue } from '#lib/seller/words.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import Counter from './Counter.svelte';
	import Options from './Options.svelte';
	import PlanView from './PlanView.svelte';
	import '#lib/styles/builder.css';

	/* Комната в 3D с подписями: сколько чего стоит в ней и на какую сумму */
	/* gentle — страница не про конструктор: на слабом устройстве 3D только по кнопке */
	let { builder, gentle = false }: { builder: Builder; gentle?: boolean } = $props();

	const i18n = useI18n();
	const { tr, money } = i18n;
	const x = $derived(builderTexts[i18n.lang]);

	let frame: HTMLDivElement;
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

	const tags = $derived(builder.groups.filter((g) => g.sum).slice(0, 6));
	const labels: Record<string, HTMLElement> = {};
	let sizes: Record<string, [number, number]> = {};

	/* Подпись стоит над своей вещью. Кому не хватило места — ждёт поворота: дорогое важнее */
	function place() {
		if (!stage) return;
		const room = box.getBoundingClientRect();
		const taken = [...frame.querySelectorAll('[data-over]')].map((el) => {
			const r = el.getBoundingClientRect();
			return [r.left - room.left - 6, r.top - room.top - 6, r.right - room.left + 6, r.bottom - room.top + 6];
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
				const left = Math.min(room.width - w - 8, Math.max(8, px - w / 2));
				const up = Math.min(room.height - h - 8, Math.max(8, py - h - 10));
				shown = px > -20 && px < room.width + 20 && py > -20 && py < room.height + 20 && taken.every(([x0, y0, x1, y1]) => left > x1 || left + w < x0 || up > y1 || up + h < y0);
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
		void [tags, x, builder.selected, picked, stage];
		tick().then(() => {
			sizes = Object.fromEntries(tags.map(({ id }) => [id, [labels[id]?.offsetWidth ?? 0, labels[id]?.offsetHeight ?? 0]]));
			place();
		});
	});

	/* Карточка с выбором открывается под комнатой: на телефоне её могло быть не видно */
	async function choose(id: ThingId | null) {
		builder.selected = id === builder.selected ? null : id;
		await tick();
		if (rich) frame.querySelector('.stage__card')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
	}

	/* ---------- 3D ---------- */

	let gone = false;
	async function start() {
		try {
			const { Stage } = await import('#lib/builder/stage.ts');
			// Сборка комнаты занимает доли секунды: ждём, пока страница свободна
			await new Promise<void>((ready) => ('requestIdleCallback' in window ? requestIdleCallback(() => ready(), { timeout: 1500 }) : setTimeout(ready, 60)));
			if (gone) return;
			stage = new Stage(canvas, {
				pick: choose,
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

	$effect(() => stage?.show({ kind: project.kind, layout, floor: project.floor, walls: project.walls, tints: builder.tints }));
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

	const picked = $derived(builder.groups.find((g) => g.id === builder.selected));
	/* Есть из чего выбрать или уже выбрано два товара: строк больше, и на телефоне карточка
	   стоит под комнатой, а не поверх неё */
	const rich = $derived(!!picked && (picked.lines.length > 1 || builder.options(picked.id).length > 0));
	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

{#snippet about(line: BuyLine)}
	{@const price = lowestPrice(line.product)}
	<a class="stage__photo" href={productPath(line.product, i18n.lang)} tabindex="-1" aria-hidden="true" onclick={(e) => open(line.product, e)}><img src={line.product.image} srcset={photoSet(line.product.image)} sizes="64px" alt="" /></a>
	<p class="stage__name">
		<a href={productPath(line.product, i18n.lang)} onclick={(e) => open(line.product, e)}>{glue(tr(line.product.title))}</a>
		{#if price}<small>{priceFor(money(price), line.of?.pack ?? 1, i18n.lang)}</small>{/if}
	</p>
{/snippet}

<div class="stage">
	<div class={['stage__frame', rich && 'is-choosing']} bind:this={frame}>
		<div class={['stage__box', `is-${look}`]} bind:this={box} data-look={look}>
			<PlanView {layout} floor={project.floor} {label} />
			<canvas bind:this={canvas} aria-hidden="true"></canvas>

			{#if look === 'live'}
				<div class="stage__tags">
					{#each tags as { id, is, pieces, sum } (id)}
						<button class={['stage__tag', (builder.selected === id || builder.hovered === id) && 'is-on']} type="button" data-tag={id} {@attach (el: HTMLElement) => ((labels[id] = el), () => delete labels[id])} aria-pressed={builder.selected === id} onclick={() => choose(id)}>
							<span>{x.names[is]}</span>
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
		</div>

		{#if picked}
			<div class={['stage__card', rich && 'is-rich']} data-over data-picked={picked.id} data-place={picked.id} tabindex="-1">
				{#if rich}
					<p class="stage__place">{x.names[picked.is]}<b>{money(picked.sum)}</b></p>
				{:else}
					{@render about(picked.lines[0])}
				{/if}
				<button class="stage__close" type="button" aria-label={x.close} onclick={() => (builder.selected = null)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
				{#if rich}
					<ul class="picks">
						{#each picked.lines as line (line.id)}
							<li class="pick" data-chosen={line.id}>
								{@render about(line)}
								<Counter {builder} id={picked.id} product={line.id} name={picked.lines.length > 1 ? tr(line.product.title) : x.names[picked.is]} count={line.count} />
							</li>
						{/each}
					</ul>
					{#if picked.lines.length > 1 && picked.lines.some((l) => (l.of?.pack ?? 1) > 1)}<p class="picks__whole">{fill(x.whole, { n: picked.pieces })}</p>{/if}
					<Options {builder} slot={picked.id} />
				{:else}
					<div class="stage__count">
						<Counter {builder} id={picked.id} product={picked.lines[0].id} name={x.names[picked.is]} count={picked.lines[0].count} />
						<b>{money(picked.sum)}</b>
					</div>
				{/if}
			</div>
		{/if}
	</div>
	<p class="stage__hint">{[look === 'none' ? x.flatOnly : look === 'ask' ? '' : builder.choice ? x.hintPick : x.hint, ghosts ? x.grey : ''].filter(Boolean).join('. ')}</p>
</div>
