<script lang="ts">
	import { page } from '$app/state';
	import { productPath } from '#lib/catalog/address.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { firstGrapheme } from '#lib/catalog/card.ts';
	import { shopIcon } from '#lib/catalog/logos.ts';
	import { bestOffer } from '#lib/catalog/prices.ts';
	import Icon from '#lib/components/Icon.svelte';
	import RoomDrawing from '#lib/components/repair/RoomDrawing.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { floorArea, LIMITS, MATERIALS, needs, OPTIONS, readRoom, readSize, roomQuery, shopRows, toLines, total, wallArea, type MaterialKey, type Need, type Place, type Plan, type Room } from '#lib/repair/calc.ts';
	import { repairTexts } from '#lib/repair/texts.ts';
	import { fill, form } from '#lib/seller/words.ts';
	import { shareLink } from '#lib/share.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import '#lib/styles/repair.css';

	/* Калькулятор ремонта. Считает браузер по каталогу страницы: у гостя в нём только самые
	   низкие цены, цены магазинов появляются после входа */
	const i18n = useI18n();
	const { t, tr, money } = i18n;
	const catalog = useCatalog();
	const x = $derived(repairTexts[i18n.lang]);

	const ROOMS: { key: 'bedroom' | 'kitchen' | 'bath'; room: Room; plan: Plan }[] = [
		{ key: 'bedroom', room: { length: 4, width: 3.2, height: 2.7, doors: 1, windows: 1 }, plan: { floor: 'laminate', walls: 'wallpaper', ceiling: 'paint' } },
		{ key: 'kitchen', room: { length: 3.6, width: 3, height: 2.7, doors: 1, windows: 1 }, plan: { floor: 'tile', walls: 'paint', ceiling: 'paint' } },
		{ key: 'bath', room: { length: 2.4, width: 1.8, height: 2.5, doors: 1, windows: 0 }, plan: { floor: 'tile', walls: 'tile', ceiling: 'drywall' } }
	];
	const SIZES = ['length', 'width', 'height'] as const;
	const limit = (key: (typeof SIZES)[number]) => (key === 'height' ? LIMITS.height : LIMITS.side);

	// «14,91» по-русски и по-узбекски, «14.91» по-английски
	const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', i18n.lang === 'en' ? '.' : ',');
	const typed = (room: Room) => ({ length: num(room.length), width: num(room.width), height: num(room.height) });

	// По присланной ссылке открывается комната из неё, иначе — первый пример
	const shared = readRoom(page.url.searchParams);
	const start = shared ?? ROOMS[0];
	let chosen = $state<string | null>(shared ? null : ROOMS[0].key);
	let text = $state(typed(start.room));
	let holes = $state({ doors: start.room.doors, windows: start.room.windows });
	let plan = $state<Plan>({ ...start.plan });

	function pick(i: number) {
		const { key, room, plan: ready } = ROOMS[i];
		chosen = key;
		text = typed(room);
		holes = { doors: room.doors, windows: room.windows };
		plan = { ...ready };
	}

	const size = $derived({ length: readSize(text.length, LIMITS.side), width: readSize(text.width, LIMITS.side), height: readSize(text.height, LIMITS.height) });
	const room = $derived<Room | null>(size.length && size.width && size.height ? { length: size.length, width: size.width, height: size.height, ...holes } : null);
	// Пока размер набирают, чертёж показывает последнюю правильную комнату
	let drawn = $state.raw<Room>(start.room);
	$effect.pre(() => {
		if (room) drawn = room;
	});

	const has = (key: MaterialKey) => catalog.products.some((p) => p.id === MATERIALS[key].id);
	const choices = $derived(
		(Object.keys(OPTIONS) as Place[]).map((place) => ({
			place,
			options: Object.keys(x.options[place]).filter((o) => {
				const key = (OPTIONS[place] as Record<string, MaterialKey | undefined>)[o];
				return !key || has(key);
			})
		}))
	);

	const lines = $derived(room ? toLines(needs(room, plan), catalog.products) : []);
	const best = $derived(total(lines));
	const rows = $derived(shopRows(lines).slice(0, 6));
	const full = $derived(rows.filter((r) => !r.missing.length));
	const priced = $derived(full.some((r) => r.sum !== null));
	const over = (sum: number) => (best ? (sum / best - 1) * 100 : 0);
	const top = $derived(Math.max(0, ...full.map((r) => over(r.sum ?? 0))));
	const percent = (n: number) => num(n < 1 ? Math.round(n * 10) / 10 : Math.round(n));

	const shopName = (id: string) => catalog.refs.platforms.find((p) => p.id === id)?.name ?? id;
	const cheapest = (product: Product) => {
		const offer = bestOffer(product);
		return offer ? shopName(offer.platform) : '';
	};
	const place = ({ places }: Need) => (places.length === 1 ? x.places[places[0]] : places.includes('ceiling') ? x.both : x.tiled);
	const UNIT = { laminate: 'pack', floorTile: 'pack', wallTile: 'pack', grout: 'pack', wallpaper: 'roll', paint: 'can', drywall: 'sheet', profile: 'piece' } as const;
	// Число не отрывается от своего слова, перенос — только после запятой
	const whole = (s: string) => s.replaceAll(' ', '\u00a0');
	const amount = ({ key, packs, amount: n }: Need) => whole(form(x.amounts[UNIT[key]], packs, i18n.lang)) + (MATERIALS[key].byArea ? `, ${whole(fill(x.square, { n: num(n) }))}` : '');
	const materialName = (key: MaterialKey) => {
		const product = catalog.products.find((p) => p.id === MATERIALS[key].id);
		return product ? tr(product.title) : key;
	};

	const used = $derived(new Set(lines.map((l) => l.need.key)));
	const notes = $derived([
		...(['laminate', 'floorTile', 'wallTile', 'drywall'].some((k) => used.has(k as MaterialKey)) ? [x.spare] : []),
		...(used.has('grout') ? [x.grout] : []),
		...(used.has('wallpaper') ? [x.paper] : []),
		...(used.has('paint') ? [x.paint] : [])
	]);
	const extras = $derived([...new Set([...used].flatMap((k) => x.extras[k] ?? []))].join(', '));

	/* Карточка ссылки в мессенджере: размеры, материалы и самая низкая сумма присланной комнаты */
	const sharedTitle = (r: Room) => fill(x.sharedTitle, { length: num(r.length), width: num(r.width) });
	const card = $derived.by(() => {
		const list = shared ? toLines(needs(shared.room, shared.plan), catalog.products) : [];
		if (!shared || !total(list)) return { title: x.metaTitle, text: x.metaText };
		const chosenPlan = (Object.keys(OPTIONS) as Place[]).filter((p) => shared.plan[p] !== 'none');
		const words = chosenPlan.map((p, i) => `${i ? x.places[p].toLocaleLowerCase() : x.places[p]}: ${(x.options[p] as Record<string, string>)[shared.plan[p]].toLocaleLowerCase()}`);
		return { title: sharedTitle(shared.room), text: fill(x.sharedText, { plan: words.join(', '), sum: money(total(list)) }) };
	});

	function share() {
		if (room) void shareLink(`/${i18n.lang}/calculator?${roomQuery(room, plan)}`, sharedTitle(room), t('share.copied'));
	}

	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}
</script>

<Seo title={card.title} description={card.text} />

{#snippet sign(platform: string)}
	{@const icon = shopIcon(platform)}
	{#if icon}<img src={icon} alt="" width="28" height="28" />{:else}<span class="calc__letter" aria-hidden="true">{firstGrapheme(shopName(platform)).toLocaleUpperCase()}</span>{/if}
{/snippet}

{#snippet stepper(key: 'doors' | 'windows')}
	{@const [min, max] = LIMITS[key]}
	<div class="calc__count" role="group" aria-label={x[key]}>
		<span>{x[key]}</span>
		<button type="button" aria-label={fill(x.less, { name: x[key] })} disabled={holes[key] <= min} onclick={() => ((holes[key] -= 1), (chosen = null))}>−</button>
		<output id="calc-{key}">{holes[key]}</output>
		<button type="button" aria-label={fill(x.more, { name: x[key] })} disabled={holes[key] >= max} onclick={() => ((holes[key] += 1), (chosen = null))}>+</button>
	</div>
{/snippet}

<div class="page">
	<section class="calc" id="calculator" aria-labelledby="calc-title">
		<h1 class="section__title" id="calc-title">{t('calculator.title')}</h1>
		<p class="calc__sub">{x.sub}</p>

		<div class="calc__grid">
			<form class="calc__form" onsubmit={(e) => e.preventDefault()}>
				<div class="calc__rooms" role="group" aria-label={x.examples}>
					{#each ROOMS as { key }, i (key)}
						<button type="button" aria-pressed={chosen === key} data-room={key} onclick={() => pick(i)}>{x.rooms[key]}</button>
					{/each}
				</div>

				<div class="calc__drawing">
					<RoomDrawing room={drawn} {plan} label={fill(x.drawing, { length: num(drawn.length), width: num(drawn.width), height: num(drawn.height) })} metre={(n) => fill(x.metre, { n: num(n) })} />
				</div>

				<div class="calc__sizes">
					{#each SIZES as key (key)}
						{@const wrong = size[key] === null}
						<label class="calc__field">
							<span>{x.sizes[key]}</span>
							<input id="calc-{key}" type="text" inputmode="decimal" autocomplete="off" maxlength="5" aria-invalid={wrong} aria-describedby={wrong ? `calc-${key}-hint` : undefined} bind:value={() => text[key], (v) => ((text[key] = v), (chosen = null))} />
							{#if wrong}<small id="calc-{key}-hint">{fill(x.range, { min: num(limit(key)[0]), max: num(limit(key)[1]) })}</small>{/if}
						</label>
					{/each}
				</div>
				<div class="calc__counts">
					{@render stepper('doors')}
					{@render stepper('windows')}
				</div>

				{#each choices as { place: where, options } (where)}
					<fieldset class="calc__choice">
						<legend>{x.places[where]}</legend>
						{#each options as option (option)}
							<label><input type="radio" name="calc-{where}" value={option} checked={plan[where] === option} onchange={() => ((plan = { ...plan, [where]: option }), (chosen = null))} /><span>{(x.options[where] as Record<string, string>)[option]}</span></label>
						{/each}
					</fieldset>
				{/each}

				<!-- На телефоне список ниже формы: сумма видна сразу, а нажатие ведёт к списку -->
				{#if best > 0}<a class="calc__jump" href="#calc-list"><span>{x.jump}</span><b>{money(best)}</b></a>{/if}
			</form>

			<div class="calc__result">
				<div class="calc__list" id="calc-list">
					<div class="calc__head">
						<h2>{x.list}</h2>
						{#if room}<p>{whole(fill(x.area, { floor: num(floorArea(room)), walls: num(Math.round(wallArea(room) * 10) / 10) })).replace(',\u00a0', ', ')}</p>{/if}
						{#if lines.length}<button class="calc__share" type="button" onclick={share}><Icon name="share" /><span>{t('share.button')}</span></button>{/if}
					</div>
					{#if lines.length}
						<ul>
							{#each lines as { need, product, sum } (need.key)}
								<li>
									<a class="calc__item" href={productPath(product, i18n.lang)} data-material={need.key} onclick={(e) => open(product, e)}>
										<span class="calc__thumb"><img src={product.image} srcset={photoSet(product.image)} sizes="72px" alt="" loading="lazy" /></span>
										<span class="calc__name"><small>{place(need)}</small>{tr(product.title)}</span>
										<span class="calc__amount">{amount(need)}</span>
										<b class="calc__price">{sum === null ? t('sheet.outOfStock') : money(sum)}</b>
										{#if catalog.unlocked && cheapest(product)}<small class="calc__where">{fill(x.cheapest, { shop: cheapest(product) })}</small>{/if}
									</a>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="calc__empty">{room ? x.nothing : x.wrong}</p>
					{/if}
				</div>

				{#if best > 0}
					<div class="calc__total" aria-live="polite">
						<p class="calc__sum"><span>{x.total}</span><strong id="calc-total">{money(best)}</strong><span>{x.totalSub}</span></p>

						{#if priced}
							<div class="calc__shops">
								<h2>{x.oneShop}</h2>
								{#if top > 0}<p>{x.oneShopSub}</p>{/if}
								<ul>
									{#each rows as row, i (row.platform)}
										<li class={['calc__bar', i === 0 && 'is-best', row.missing.length > 0 && 'is-short']} data-shop={row.platform}>
											{@render sign(row.platform)}
											<span class="calc__shop">{shopName(row.platform)}</span>
											{#if row.missing.length}
												<span class="calc__lacks">{fill(x.lacks, { what: materialName(row.missing[0]) })}</span>
											{:else}
												<span class="calc__track">
													<span class="calc__base" style="--p:{100 / (100 + top)}">{money(row.sum ?? 0)}</span>
													{#if over(row.sum ?? 0) > 0}
														<span class="calc__over" style="--p:{over(row.sum ?? 0) / (100 + top)}"></span>
														<span class="calc__pct">+{percent(over(row.sum ?? 0))}%</span>
													{/if}
												</span>
											{/if}
										</li>
									{/each}
								</ul>
							</div>
						{:else if full.length}
							<div class="calc__shops">
								<h2>{x.guest}</h2>
								<ul class="calc__signs">
									{#each full as row (row.platform)}<li data-shop={row.platform}>{@render sign(row.platform)}<span>{shopName(row.platform)}</span></li>{/each}
								</ul>
								<button class="btn btn--primary" type="button" data-auth="register" onclick={(e) => dialogs.openAuth('register', e)}>{x.show}</button>
							</div>
						{:else}
							<p class="calc__none">{x.noShop}</p>
						{/if}
					</div>

					<div class="calc__notes">
						<h2>{x.notes}</h2>
						<ul>{#each notes as note (note)}<li>{note}</li>{/each}</ul>
						{#if extras}<p>{fill(x.extra, { what: extras })}</p>{/if}
					</div>
				{/if}
			</div>
		</div>
	</section>
</div>
