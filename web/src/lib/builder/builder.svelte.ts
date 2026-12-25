import { total } from '../catalog/basket.ts';
import type { Product } from '../types.ts';
import { sizeLimits, type Kind, type Size } from './layout.ts';
import { addable, build, fit, floorTotal, setCount, setNumber, shopping, sizeFor, start, wanted, type FloorFinish, type Project, type Refusal, type WallFinish } from './plan.ts';
import type { ThingId } from './things.ts';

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
	sum = $derived.by(() => total(this.lines));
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
	/* null — получилось, иначе причина отказа */
	count(id: ThingId, n: number): Refusal | null {
		const next = setCount(this.project, id, n, this.products);
		if (!('kind' in next)) return next;
		this.project = next;
		if (!this.layout.placed[id] && this.selected === id) this.selected = null;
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
