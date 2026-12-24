<script lang="ts">
	import '#lib/styles/winter.css';

	/* Зимний фон главной, три слоя под страницей: снегопад во весь экран (.frost), над
	   ним шапка — небо, хлопья и сугробы (.snow), спереди ёлки по краям (.forest).
	   Снег на буквах, поиске и карточках — в winter.css. Когда зима, решает lib/season.ts */
</script>

<div class="frost" aria-hidden="true">
	<div class="snow__sway"><div class="snow__fall"></div></div>
</div>

<div class="snow" aria-hidden="true">
	<!-- Хлопья под сугробами: падают за них, а не поверх -->
	<div class="snow__sway"><div class="snow__fall"></div></div>
	<div class="snow__sway snow__sway--near"><div class="snow__fall"></div></div>
	<!-- Где по бокам нет места, ёлки стоят на сугробах шапки -->
	<div class="snow__grove"></div>
	<svg class="snow__hills" viewBox="0 0 1440 130" preserveAspectRatio="none">
		<defs>
			{#each [1, 2, 3] as n (n)}
				<linearGradient id="snow-{n}" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="var(--hill-{n})" />
					<stop offset={n === 3 ? 0.7 : 0.95} stop-color="var(--hill-{n}-low)" />
				</linearGradient>
			{/each}
		</defs>
		<path fill="url(#snow-1)" d="M0 130V40C40 44 80 47 120 47C160 47 200 44 240 42C280 40 320 37 360 37C400 36 440 36 480 35C520 35 560 33 600 29C640 25 680 20 720 16C760 12 800 9 840 10C880 10 920 14 960 19C1000 24 1040 29 1080 32C1120 36 1160 37 1200 37C1240 38 1280 37 1320 38C1360 39 1400 41 1440 43V130Z" />
		<path fill="url(#snow-2)" d="M0 130V61C40 58 80 58 120 57C160 56 200 54 240 49C280 45 320 39 360 38C400 37 440 40 480 46C520 51 560 59 600 63C640 66 680 67 720 66C760 65 800 65 840 66C880 67 920 69 960 68C1000 67 1040 62 1080 56C1120 49 1160 42 1200 40C1240 37 1280 39 1320 43C1360 47 1400 51 1440 53V130Z" />
		<path fill="url(#snow-3)" d="M0 130V75C40 73 80 71 120 70C160 69 200 70 240 72C280 74 320 78 360 81C400 84 440 88 480 89C520 91 560 92 600 91C640 91 680 90 720 89C760 88 800 88 840 88C880 88 920 89 960 88C1000 88 1040 87 1080 84C1120 82 1160 78 1200 75C1240 72 1280 70 1320 69C1360 68 1400 69 1440 71V130Z" />
	</svg>
</div>

<div class="forest" aria-hidden="true">
	{#each ['', 'forest__side--right'] as side (side)}
		<div class={['forest__side', side]}>
			<div class="snow__sway"><div class="snow__fall"></div></div>
		</div>
	{/each}
</div>
