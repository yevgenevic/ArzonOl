<script lang="ts">
	import { DOOR, WINDOW, type Layout } from '#lib/builder/layout.ts';
	import type { FloorFinish } from '#lib/builder/plan.ts';
	import { sizeOf } from '#lib/builder/space.ts';
	import { isThing } from '#lib/builder/things.ts';

	/* План сверху: виден сразу, пока грузится 3D, и вместо него, если браузер 3D не умеет */
	let { layout, floor, label }: { layout: Layout; floor: FloorFinish; label: string } = $props();

	const n = (v: number) => Math.round(v * 1000) / 1000;
	// Высокое рисуем поверх низкого, как видно сверху
	const spots = $derived([...layout.spots].sort((a, b) => a.y + sizeOf(a)[2] - b.y - sizeOf(b)[2]));
</script>

<svg class="plan" viewBox="{n(-0.4)} {n(-0.4)} {n(layout.w + 0.8)} {n(layout.d + 0.8)}" role="img" aria-label={label}>
	{#each layout.rooms as room, i (i)}
		<rect class={['plan__floor', `is-${room.kind === 'bath' && floor !== 'none' ? 'tile' : floor}`]} x={n(room.x)} y={n(room.z)} width={n(room.w)} height={n(room.d)} />
	{/each}
	{#each spots as { id, of, x, z, r }, i (i)}
		{@const [w, d] = sizeOf({ id, of })}
		<rect class={['plan__thing', !isThing(id) && 'is-ghost']} style:fill={of?.tint} x={n(-w / 2)} y={n(-d / 2)} width={n(w)} height={n(d)} rx="0.05" transform="translate({n(x)} {n(z)}) rotate({-r})" />
	{/each}
	{#each layout.walls as wall, i (i)}
		{@const flat = wall.z0 === wall.z1}
		<line class={['plan__wall', wall.outer && 'is-outer']} x1={n(wall.x0)} y1={n(wall.z0)} x2={n(wall.x1)} y2={n(wall.z1)} />
		{#each wall.openings as o, k (k)}
			{@const half = (o.kind === 'door' ? DOOR.width : WINDOW.width) / 2}
			<line class="plan__{o.kind}" x1={n(wall.x0 + (flat ? o.at - half : 0))} y1={n(wall.z0 + (flat ? 0 : o.at - half))} x2={n(wall.x0 + (flat ? o.at + half : 0))} y2={n(wall.z0 + (flat ? 0 : o.at + half))} />
		{/each}
	{/each}
</svg>
