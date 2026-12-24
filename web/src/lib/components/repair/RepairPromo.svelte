<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import type { Plan, Room } from '#lib/repair/calc.ts';
	import { promo } from '#lib/repair/promo.ts';
	import RoomDrawing from './RoomDrawing.svelte';

	/* Блок-ссылка на калькулятор ремонта */
	const i18n = useI18n();
	const x = $derived(promo[i18n.lang]);
	const room: Room = { length: 4.4, width: 3.2, height: 2.3, doors: 1, windows: 1 };
	const plan: Plan = { floor: 'laminate', walls: 'wallpaper', ceiling: 'none' };
</script>

<section class="repair" id="repair" aria-labelledby="repair-title">
	<div class="repair__text">
		<h2 id="repair-title">{x.title}</h2>
		<p>{x.text}</p>
		<a class="btn btn--primary" href="/{i18n.lang}/calculator">{x.button}</a>
	</div>
	<div class="repair__room"><RoomDrawing {room} {plan} /></div>
</section>
