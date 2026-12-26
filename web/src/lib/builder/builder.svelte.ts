import { total } from '../catalog/basket.ts';
import { lowestPrice } from '../catalog/prices.ts';
import type { MaterialKey } from '../repair/calc.ts';
import type { Product } from '../types.ts';
import { materials, variants } from './fits.ts';
import { sizeLimits, type Kind, type Size } from './layout.ts';
import { addable, build, fit, floorTotal, groups, material, setCount, setNumber, shopping, sizeFor, start, swap, wanted, type FloorFinish, type Project, type Refusal, type Slot, type WallFinish } from './plan.ts';
import { isThing, type ThingId } from './things.ts';

/* Другой товар на то же место: за сколько штук его цена */
export interface Option {
	product: Product;
	price: number;
	pack: number;
}

/* Состояние конструктора: одно и то же на главной и на своей странице */
export class Builder {
	project = $state.raw<Project>(start('flat'));
	selected = $state<ThingId | null>(null);
	hovered = $state<ThingId | null>(null);

	private get: () => Product[];
	constructor(initial: Project, products: () => Product[]) {
		this.project = initial;
		this.get = products;
	}

	get products() {
		return this.get();
	}

	size = $derived.by(() => sizeFor(this.project));
	limits = $derived.by(() => sizeLimits(this.project.kind, this.project.n));
	layout = $derived.by(() => build(this.project, this.products));
	lines = $derived.by(() => shopping(this.layout, this.project, this.products));
	/* То же по местам в комнате: два вида стульев — одна подпись */
	groups = $derived.by(() => groups(this.layout, this.products));
	sum = $derived.by(() => total(this.lines));
	/* Есть ли в комнате хоть одна вещь, которую можно поменять на другую */
	choice = $derived.by(() => this.groups.some((g) => this.options(g.id).length > 0));
	tints = $derived.by(() => {
		const { floor, walls, picks } = this.project;
		const tint = (key: MaterialKey | null) => (key ? material(key, picks, this.products)?.tint : undefined);
		return { floor: tint(floor === 'tile' ? 'floorTile' : floor === 'none' ? null : floor), walls: tint(walls === 'tile' ? 'wallTile' : walls === 'none' ? null : walls) };
	});
	area = $derived.by(() => floorTotal(this.layout));
	extra = $derived.by(() => addable(this.project, this.layout, this.products));
	/* Что просили, но не поместилось. Вещь без своей опоры сюда не входит */
	missing = $derived.by(() => {
		const want = wanted(this.project, this.products);
		return (Object.entries(want) as [ThingId, number][]).map(([id, n]) => ({ id, n: n - (this.layout.placed[id] ?? 0) })).filter(({ id, n }) => n > 0 && !['t11', 't05', 'f10', 't07', 't12', 'q08'].includes(id));
	});

	kind(kind: Kind) {
		this.project = { ...start(kind) };
		this.selected = null;
	}
	number(n: number) {
		this.project = setNumber(this.project, n);
	}
	resize(size: Size | null) {
		this.project = { ...this.project, size };
	}
	finish(change: { floor?: FloorFinish; walls?: WallFinish }) {
		this.project = { ...this.project, ...change };
	}
	/* Чем ещё можно занять это место: дешёвые первыми. Пусто — выбирать не из чего */
	options(slot: Slot): Option[] {
		const taken = new Set(this.lines.filter((l) => (l.thing ?? l.finish) === slot).map((l) => l.id));
		const fits = isThing(slot) ? variants(slot, this.project.kind, this.products) : materials(slot, this.products).map(({ product }) => ({ product, pack: 1 }));
		return fits
			.flatMap(({ product: id, pack }) => {
				const product = taken.has(id) ? undefined : this.products.find((p) => p.id === id);
				const price = product ? lowestPrice(product) : null;
				return product && price !== null ? [{ product, price, pack }] : [];
			})
			.sort((a, b) => a.price / a.pack - b.price / b.pack);
	}
	/* null — получилось, иначе причина отказа */
	count(id: ThingId, n: number, product?: string): Refusal | null {
		return this.apply(setCount(this.project, id, n, this.products, product), id);
	}
	swap(slot: Slot, product: string): Refusal | null {
		return this.apply(swap(this.project, slot, product, this.products), slot);
	}
	private apply(next: Project | Refusal, slot: Slot): Refusal | null {
		if (!('kind' in next)) return next;
		this.project = next;
		if (this.selected === slot && !this.layout.placed[this.selected]) this.selected = null;
		return null;
	}
	/* Что пришлось убрать, чтобы уложиться */
	fit(budget: number): ThingId[] {
		const before = this.layout.placed;
		this.project = fit(this.project, budget, this.products);
		const after = this.layout.placed;
		return (Object.keys(before) as ThingId[]).filter((id) => !after[id]);
	}
}
