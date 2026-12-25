<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { Builder } from '#lib/builder/builder.svelte.ts';
	import { NUMBER } from '#lib/builder/layout.ts';
	import { build, FLOORS, projectQuery, readProject, shopping, start, WALLS, type BuyLine } from '#lib/builder/plan.ts';
	import { builderTexts } from '#lib/builder/texts.ts';
	import { packOf, type ThingId } from '#lib/builder/things.ts';
	import { brief, listOf, num, refusalText } from '#lib/builder/words.ts';
	import { productPath } from '#lib/catalog/address.ts';
	import { basketTexts } from '#lib/catalog/basket-texts.ts';
	import { total } from '#lib/catalog/basket.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { bestOffer, lowestPrice } from '#lib/catalog/prices.ts';
	import Counter from '#lib/components/builder/Counter.svelte';
	import Kinds from '#lib/components/builder/Kinds.svelte';
	import Range from '#lib/components/builder/Range.svelte';
	import Stage from '#lib/components/builder/Stage.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import ShopTotals from '#lib/components/ShopTotals.svelte';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { photoSet } from '#lib/photo.ts';
	import { MATERIALS } from '#lib/repair/calc.ts';
	import { repairTexts } from '#lib/repair/texts.ts';
	import { fill, form, glue } from '#lib/seller/words.ts';
	import { shareLink } from '#lib/share.ts';
	import { isPlainClick, productSheet } from '#lib/state/product.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import type { Product } from '#lib/types.ts';
	import '#lib/styles/builder.css';

	/* 3D-конструктор: объект и размер → комната, список и сумма. Считает браузер по каталогу
	   страницы: у гостя в нём только самые низкие цены */
	const i18n = useI18n();
	const { t, tr, money } = i18n;
	const catalog = useCatalog();
	const x = $derived(builderTexts[i18n.lang]);
	const words = $derived(basketTexts[i18n.lang]);
	const repair = $derived(repairTexts[i18n.lang]);

	// По ссылке открывается комната из неё
	const shared = readProject(page.url.searchParams);
	const builder = new Builder(shared ?? start('flat'), () => catalog.products);

	const project = $derived(builder.project);
	const range = $derived(NUMBER[project.kind]);
	const things = $derived(builder.lines.filter((l) => !l.finish));
	const finish = $derived(builder.lines.filter((l) => l.finish));
	const changed = $derived(project.size !== null || Object.keys(project.counts).length > 0);
	const metres = (n: number) => num(n, i18n.lang);

	// Адрес повторяет комнату: обновили страницу или вернулись назад — она та же
	let timer: ReturnType<typeof setTimeout> | undefined;
	let opened = true;
	$effect(() => {
		const query = projectQuery(project);
		if (opened) {
			opened = false;
			return;
		}
		timer = setTimeout(() => replaceState(`?${query}`, page.state), 400);
		return () => clearTimeout(timer);
	});

	/* ---------- Бюджет ---------- */

	const group = (n: number) => n.toLocaleString('ru-RU').replace(/\s/g, ' ');
	let budgetText = $state('');
	const budget = $derived(Number(budgetText.replace(/\D/g, '').slice(0, 12)));
	const left = $derived(budget - builder.sum);
	function fitBudget() {
		const gone = builder.fit(budget);
		toast([gone.length ? fill(x.fitted, { what: listOf(gone, i18n.lang) }) : '', builder.sum > budget ? x.fitNothing : ''].filter(Boolean).join('. '));
	}

	/* ---------- Список ---------- */

	const whole = (s: string) => s.replaceAll(' ', '\u00a0');
	const UNIT = { laminate: 'pack', floorTile: 'pack', wallTile: 'pack', grout: 'pack', wallpaper: 'roll', paint: 'can', drywall: 'sheet', profile: 'piece' } as const;
	const amount = ({ finish: key, count, amount: n }: BuyLine) => (key ? whole(form(repair.amounts[UNIT[key]], count, i18n.lang)) + (MATERIALS[key].byArea ? `, ${whole(fill(repair.square, { n: metres(n) }))}` : '') : '');
	const shopName = (id: string) => catalog.refs.platforms.find((p) => p.id === id)?.name ?? id;
	const cheapest = (product: Product) => {
		const offer = catalog.unlocked ? bestOffer(product) : null;
		return offer ? shopName(offer.platform) : '';
	};
	function add(id: ThingId) {
		const refusal = builder.count(id, 1);
		if (refusal) return toast(refusalText(refusal, i18n.lang));
		builder.selected = id;
	}
	function open(product: Product, e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!isPlainClick(e)) return;
		e.preventDefault();
		productSheet.open(product, i18n.lang, e.currentTarget, e.detail > 0);
	}

	const per = $derived([
		...(range && x.per[project.kind] ? [`${brief(builder.sum / project.n, i18n.lang)} ${x.per[project.kind]}`] : []),
		`${brief(builder.sum / builder.area, i18n.lang)} ${x.perMetre}`
	]);
	const used = $derived(new Set(builder.lines.map((l) => l.finish ?? l.id)));
	const notes = $derived([
		x.note.sizes,
		...(used.has('laminate') || used.has('floorTile') || used.has('wallTile') ? [x.note.spare] : []),
		...(used.has('paint') ? [x.note.paint] : []),
		...(used.has('wallpaper') ? [x.note.paper] : []),
		...(used.has('wallTile') ? [x.note.bath] : []),
		...(used.has('t03') ? [x.note.cool] : []),
		...(project.kind === 'cafe' ? [x.note.cafe] : [])
	]);

	/* ---------- Ссылка ---------- */

	const cardTitle = $derived(`${x.kinds[project.kind]}, ${fill(x.area, { n: num(builder.area, i18n.lang, 0) })}: ${money(builder.sum)}`);
	/* Карточка в мессенджере описывает присланную комнату и не меняется, пока её двигают */
	const card = $derived.by(() => {
		const lines = shared ? shopping(build(shared, catalog.products), shared, catalog.products) : [];
		if (!shared || !total(lines)) return { title: x.metaTitle, text: x.metaText };
		const main = lines.filter((l) => !l.finish).slice(0, 4);
		return {
			title: `${x.kinds[shared.kind]}: ${money(total(lines))} | ArzonOL`,
			text: main.map((l) => `${x.names[l.id as ThingId]}, ${fill(x.piece, { n: l.count * packOf(l.id as ThingId) })}`).join('; ')
		};
	});
	const share = () => void shareLink(`/${i18n.lang}/constructor?${projectQuery(project)}`, cardTitle, t('share.copied'));
</script>

<Seo title={card.title} description={card.text} />

{#snippet product(line: BuyLine, under: string)}
	{@const shop = cheapest(line.product)}
	<a class="buy__photo" href={productPath(line.product, i18n.lang)} tabindex="-1" aria-hidden="true" onclick={(e) => open(line.product, e)}><img src={line.product.image} srcset={photoSet(line.product.image)} sizes="64px" alt="" loading="lazy" /></a>
	<p class="buy__name">
		<a href={productPath(line.product, i18n.lang)} onclick={(e) => open(line.product, e)}>{glue(tr(line.product.title))}</a>
		<small>{under}</small>
		{#if shop}<small>{fill(words.cheapest, { shop })}</small>{/if}
	</p>
{/snippet}

{#snippet choice(name: 'floor' | 'walls', options: string[], titles: Record<string, string>)}
	<fieldset class="build__choice">
		<legend>{x[name]}</legend>
		{#each options as option (option)}
			<label><input type="radio" name="build-{name}" value={option} checked={project[name] === option} onchange={() => builder.finish({ [name]: option })} /><span>{titles[option]}</span></label>
		{/each}
	</fieldset>
{/snippet}

<div class="page">
	<section class="build" id="constructor" aria-labelledby="build-title">
		<h1 class="section__title" id="build-title">{x.title}</h1>
		<p class="build__sub">{x.sub}</p>
		<Kinds {builder} />

		<div class="build__grid">
			<div class="build__room">
				<div class="build__stage"><Stage {builder} /></div>

				<form class="build__form" onsubmit={(e) => e.preventDefault()}>
					{#if range}<Range id="number" label={x.number[project.kind] ?? ''} value={project.n} min={range.min} max={range.max} step={range.step} onchange={(n) => builder.number(n)} />{/if}
					{#if builder.limits}
						{@const { w, d } = builder.limits}
						<div class="build__sizes">
							<Range id="length" label={x.length} value={builder.size.w} min={w[0]} max={w[1]} step={0.1} text={metres} onchange={(n) => builder.resize({ ...builder.size, w: n })} />
							<Range id="width" label={x.width} value={builder.size.d} min={d[0]} max={d[1]} step={0.1} text={metres} onchange={(n) => builder.resize({ ...builder.size, d: n })} />
						</div>
					{/if}
					{#if builder.missing.length}<p class="build__cramped" role="status">{fill(x.cramped, { what: builder.missing.map(({ id, n }) => `${listOf([id], i18n.lang)}\u00a0(${n})`).join(', ') })}</p>{/if}
					{@render choice('floor', FLOORS, x.floors)}
					{@render choice('walls', WALLS, x.wallsBy)}
					{#if changed}<button class="build__reset" type="button" onclick={() => builder.kind(project.kind)}>{x.reset}</button>{/if}
				</form>
			</div>

			<div class="build__buy">
				<div class="build__sum">
					<p aria-live="polite"><span>{words.total}</span><strong id="build-total">{money(builder.sum)}</strong><span>{per.join(', ')}</span></p>
					<button class="build__share" type="button" aria-label={t('share.button')} onclick={share}><Icon name="share" /><span>{t('share.button')}</span></button>
					<div class="build__budget">
						<label for="build-budget">{x.budget}</label>
						<input id="build-budget" type="text" inputmode="numeric" autocomplete="off" placeholder={x.budgetHint} bind:value={budgetText} onblur={() => (budgetText = budget ? group(budget) : '')} />
						{#if budget}
							<span class={['build__meter', left < 0 && 'is-over']} style="--p:{Math.min(1, builder.sum / budget)}" aria-hidden="true"></span>
							<p>{fill(left < 0 ? x.short : x.leftOver, { sum: money(Math.abs(left)) })}</p>
							{#if left < 0}<button type="button" onclick={fitBudget}>{x.fit}</button>{/if}
						{/if}
					</div>
				</div>

				{#if things.length}
					<h2>{x.things}</h2>
					<ul class="buy">
						{#each things as line (line.id)}
							{@const id = line.id as ThingId}
							{@const price = lowestPrice(line.product)}
							<li class={['buy__row', (builder.hovered === id || builder.selected === id) && 'is-on']} data-buy={id} onpointerenter={(e) => e.pointerType === 'mouse' && (builder.hovered = id)} onpointerleave={() => (builder.hovered = null)}>
								{@render product(line, price ? fill(x.each, { sum: money(price) }) : '')}
								<Counter {builder} {id} count={line.count} />
								<b class="buy__sum">{line.sum === null ? t('sheet.outOfStock') : money(line.sum)}</b>
							</li>
						{/each}
					</ul>
				{/if}

				{#if builder.extra.length}
					<div class="build__extra">
						<h3>{x.add}</h3>
						<ul>
							{#each builder.extra as item (item.id)}
								<li><button type="button" data-add={item.id} onclick={() => add(item.id as ThingId)}><img src={item.image} srcset={photoSet(item.image)} sizes="36px" alt="" loading="lazy" /><span>{x.names[item.id as ThingId]}</span></button></li>
							{/each}
						</ul>
					</div>
				{/if}

				{#if finish.length}
					<h2>{x.finish}</h2>
					<ul class="buy">
						{#each finish as line (line.finish)}
							<li class="buy__row is-finish" data-buy={line.id}>
								{@render product(line, amount(line))}
								<b class="buy__sum">{line.sum === null ? t('sheet.outOfStock') : money(line.sum)}</b>
							</li>
						{/each}
					</ul>
				{/if}

				{#if builder.sum > 0}<ShopTotals lines={builder.lines} heading="h2" />{/if}

				<div class="build__notes">
					<h2>{x.notes}</h2>
					<ul>{#each notes as note (note)}<li>{note}</li>{/each}</ul>
					<p><a href="/{i18n.lang}/calculator">{x.ceiling}</a></p>
				</div>
			</div>
		</div>
	</section>
</div>
