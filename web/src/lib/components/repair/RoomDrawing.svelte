<script lang="ts">
	import type { Plan, Room } from '#lib/repair/calc.ts';
	import '#lib/styles/room.css';

	/* Комната в разрезе: пол и две стены. Каждая плоскость нарисована в метрах и
	   повёрнута матрицей, поэтому плитка, доски и полосы обоев — в настоящем масштабе.
	   metre — подпись размера; без неё рисунок без размеров, для ссылок на калькулятор */
	let { room, plan, label = '', metre }: { room: Room; plan: Plan; label?: string; metre?: (n: number) => string } = $props();

	const id = $props.id();
	const W = 360;
	const C = Math.cos(Math.PI / 6);
	const K = 0.5;

	const box = $derived.by(() => {
		const { length: l, width: w, height: h } = room;
		const H = metre ? 270 : 210;
		const [padX, padY] = metre ? [40, 26] : [6, 6];
		const s = Math.min((W - 2 * padX) / ((l + w) * C), (H - 2 * padY) / (h + (l + w) * K));
		const x = (W - (l + w) * C * s) / 2 + w * C * s;
		const y = (H - (h + (l + w) * K) * s) / 2 + h * s;
		const [cs, ks] = [C * s, K * s];
		return {
			H,
			floor: `matrix(${cs} ${ks} ${-cs} ${ks} ${x} ${y})`,
			right: `matrix(${cs} ${ks} 0 ${s} ${x} ${y - h * s})`,
			left: `matrix(${-cs} ${ks} 0 ${s} ${x} ${y - h * s})`,
			// Середины рёбер, у которых стоят размеры
			length: { x: x - w * cs + (l * cs) / 2, y: y + w * ks + (l * ks) / 2 },
			width: { x: x + l * cs - (w * cs) / 2, y: y + l * ks + (w * ks) / 2 },
			height: { x: x - w * cs, y: y + w * ks - (h * s) / 2 }
		};
	});

	/* Проёмы стоят через равные промежутки; сколько не влезает в стену, столько не рисуем */
	const spread = (count: number, wall: number, size: number) => {
		const n = Math.min(count, Math.floor(wall / (size + 0.2)));
		const step = (wall - n * size) / (n + 1);
		return Array.from({ length: n }, (_, i) => step + i * (size + step));
	};
	const doors = $derived(spread(room.doors, room.width, 0.9));
	const windows = $derived(spread(room.windows, room.length, 1.5));
	const doorHeight = $derived(Math.min(2.1, room.height - 0.05));
	const windowTop = $derived(Math.max(0.2, room.height - 2.3));
</script>

<svg class="room" viewBox="0 0 {W} {box.H}" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : 'true'}>
	<defs>
		<pattern id="{id}-laminate" width="1.2" height="0.76" patternUnits="userSpaceOnUse"><path class="room__line" d="M0 0H1.2M0 .19H1.2M0 .38H1.2M0 .57H1.2M.1 0V.19M.7 .19V.38M.35 .38V.57M.95 .57V.76" /></pattern>
		<pattern id="{id}-floor-tile" width="0.6" height="0.6" patternUnits="userSpaceOnUse"><path class="room__line" d="M0 0H.6M0 0V.6" /></pattern>
		<pattern id="{id}-tile" width="0.6" height="0.3" patternUnits="userSpaceOnUse"><path class="room__line" d="M0 0H.6M0 0V.3" /></pattern>
		<pattern id="{id}-wallpaper" width="1.06" height="1.06" patternUnits="userSpaceOnUse"><path class="room__line" d="M0 0V1.06" /><path class="room__soft" d="M.265 0V1.06M.53 0V1.06M.795 0V1.06" /></pattern>
	</defs>

	{#snippet wall(transform: string, width: number, side: string)}
		<g {transform}>
			<rect class="room__wall is-{plan.walls} {side}" {width} height={room.height} />
			{#if plan.walls === 'tile' || plan.walls === 'wallpaper'}<rect class="room__pattern is-{plan.walls}" {width} height={room.height} fill="url(#{id}-{plan.walls})" />{/if}
		</g>
	{/snippet}
	{@render wall(box.right, room.length, 'is-right')}
	{@render wall(box.left, room.width, 'is-left')}

	<g transform={box.right}>
		{#each windows as at (at)}
			<rect class="room__window" x={at} y={windowTop} width="1.5" height={Math.min(1.4, room.height - windowTop - 0.2)} />
			<path class="room__frame" d="M{at + 0.75} {windowTop}v{Math.min(1.4, room.height - windowTop - 0.2)}" />
		{/each}
	</g>
	<g transform={box.left}>
		{#each doors as at (at)}
			<rect class="room__door" x={at} y={room.height - doorHeight} width="0.9" height={doorHeight} />
			<circle class="room__knob" cx={at + 0.14} cy={room.height - doorHeight * 0.48} r="0.045" />
		{/each}
	</g>
	<g transform={box.floor}>
		<rect class="room__floor is-{plan.floor}" width={room.length} height={room.width} />
		{#if plan.floor !== 'none'}<rect class="room__pattern is-{plan.floor}" width={room.length} height={room.width} fill="url(#{id}-{plan.floor === 'tile' ? 'floor-tile' : 'laminate'})" />{/if}
	</g>

	{#if metre}
		<g class="room__size" aria-hidden="true">
			<text x={box.length.x - 6} y={box.length.y + 18} text-anchor="end">{metre(room.length)}</text>
			<text x={box.width.x + 6} y={box.width.y + 18}>{metre(room.width)}</text>
			<text x={box.height.x - 7} y={box.height.y + 5} text-anchor="end">{metre(room.height)}</text>
		</g>
	{/if}
</svg>
