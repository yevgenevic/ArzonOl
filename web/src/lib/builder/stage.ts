import {
	BoxGeometry, CanvasTexture, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
	PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, RepeatWrapping, Scene, ShadowMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
	type BufferGeometry, type Material
} from 'three';
import { DOOR, HEIGHT, WINDOW, type Kind, type Layout, type Room, type Wall } from './layout.ts';
import { model } from './models.ts';
import type { FloorFinish, WallFinish } from './plan.ts';
import { sizeOf, type Side, type Spot } from './space.ts';
import { GHOSTS, shape, type GhostId, type ThingId } from './things.ts';

/* Живая комната на WebGL. Грузится отдельно от страницы и рисует кадр, только когда
   что-то меняется. Ближние стены опускаются, чтобы не закрывать мебель */

const THICK = 0.1;
const INNER = 0.06;
/* Перегородки срезаны, чтобы за ними было видно комнату */
const CUT = 1.15;
const LOW = 0.045;
const FLAT = Math.PI / 2;
const TOP = '#00717a';
const UP = new Vector3(0, 1, 0);
const FAST = 480;
/* Обычный поворот камеры, радианы */
const FRONT = 0.72;

export interface View {
	kind: Kind;
	layout: Layout;
	floor: FloorFinish;
	walls: WallFinish;
	/* Цвет другого ламината, плитки, краски или обоев, если он назван */
	tints: { floor?: string; walls?: string };
}
export interface StageEvents {
	pick(id: ThingId | null): void;
	hover(id: ThingId | null): void;
	/* Кадр нарисован: пора передвинуть подписи */
	frame(): void;
}

/* ---------- Рисунок пола и обоев ---------- */

function texture(width: number, height: number, metres: [number, number], draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
	const canvas = document.createElement('canvas');
	[canvas.width, canvas.height] = [width, height];
	draw(canvas.getContext('2d')!);
	const map = new CanvasTexture(canvas);
	map.wrapS = map.wrapT = RepeatWrapping;
	map.repeat.set(1 / metres[0], 1 / metres[1]);
	map.colorSpace = SRGBColorSpace;
	map.anisotropy = 8;
	return map;
}
/* Одинаковый при каждой загрузке: случайные числа давали бы новый пол при каждом выборе */
const noise = (i: number) => {
	const n = Math.sin(i * 127.1) * 43758.5453;
	return n - Math.floor(n);
};

const laminate = () =>
	texture(512, 512, [2.4, 1.52], (c) => {
		const h = 512 / 8;
		const tones = ['#d9b27c', '#d2a870', '#dfba88', '#cda269', '#d6ad76', '#dbb581'];
		for (let row = 0; row < 8; row++)
			for (let i = -1; i < 2; i++) {
				const x = i * 256 + ((row * 97) % 256);
				c.fillStyle = tones[Math.floor(noise(row * 5 + ((i + 2) % 2)) * tones.length)];
				c.fillRect(x, row * h, 256, h);
				c.fillStyle = 'rgb(120 78 32 / 0.09)';
				for (let k = 0; k < 5; k++) c.fillRect(x, row * h + 6 + noise(row * 31 + k) * (h - 12), 256, 1.4);
				c.fillStyle = 'rgb(92 58 22 / 0.32)';
				c.fillRect(x, row * h, 1.6, h);
			}
		c.fillStyle = 'rgb(92 58 22 / 0.26)';
		for (let row = 0; row < 8; row++) c.fillRect(0, row * h, 512, 1.4);
	});
const tiles = () =>
	texture(512, 512, [1.2, 1.2], (c) => {
		for (let i = 0; i < 4; i++) {
			const [x, y] = [(i % 2) * 256, Math.floor(i / 2) * 256];
			c.fillStyle = ['#dde3e2', '#d5dcdb', '#d9e0df', '#e0e6e5'][i];
			c.fillRect(x, y, 256, 256);
			c.strokeStyle = 'rgb(110 128 133 / 0.2)';
			c.lineWidth = 3;
			for (let k = 0; k < 3; k++) {
				c.beginPath();
				c.moveTo(x + noise(i * 7 + k) * 256, y);
				c.bezierCurveTo(x + noise(i + k * 3) * 256, y + 90, x + noise(i * 3 + k) * 256, y + 170, x + noise(i * 11 + k) * 256, y + 256);
				c.stroke();
			}
		}
		c.fillStyle = '#a9b5b7';
		for (const at of [0, 256]) {
			c.fillRect(at, 0, 4, 512);
			c.fillRect(0, at, 512, 4);
		}
	});
const wallpaper = () =>
	texture(256, 64, [1.06, 1.06], (c) => {
		c.fillStyle = '#e7efe9';
		c.fillRect(0, 0, 256, 64);
		c.fillStyle = '#cfe0da';
		for (let x = 0; x < 256; x += 64) c.fillRect(x, 0, 26, 64);
		c.fillStyle = 'rgb(0 113 122 / 0.22)';
		for (let x = 0; x < 256; x += 64) c.fillRect(x + 44, 0, 2.5, 64);
	});
/* Плитка 30×60, широкой стороной по стене */
const wallTiles = () =>
	texture(256, 256, [1.2, 1.2], (c) => {
		c.fillStyle = '#f3f6f6';
		c.fillRect(0, 0, 256, 256);
		c.fillStyle = '#b7c5c7';
		for (let row = 0; row < 4; row++) c.fillRect(0, row * 64, 256, 2);
		for (const x of [0, 128]) c.fillRect(x, 0, 2, 256);
	});

/* ---------- Сцена ---------- */

interface Placed {
	spot: Spot;
	key: string;
	from: Matrix4;
	to: Matrix4;
	/* Другой товар того же вида больше или меньше обычного */
	stretch: Vector3;
	/* Новая вещь вырастает на своём месте с небольшой задержкой */
	born: number | null;
}
interface Batch {
	/* Место и товар: разные товары на одном месте рисуются отдельно */
	key: string;
	id: ThingId | GhostId;
	items: Placed[];
	meshes: InstancedMesh[];
}

const matrixOf = ({ x, y, z, r }: Spot, scale = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(UP, (r * Math.PI) / 180), new Vector3(scale, scale, scale));
const keyOf = ({ id, of }: Spot) => (of && of.product !== id ? `${id}/${of.product}` : id);
/* Вид товара — модель, его размер — во сколько раз она растянута */
function stretchOf({ of }: Spot): Vector3 {
	if (!of) return new Vector3(1, 1, 1);
	const [w, d, h] = shape(of.shape).size;
	return new Vector3(of.size[0] / w, of.size[2] / h, of.size[1] / d);
}
const ease = (t: number) => 1 - (1 - t) ** 3;
const spring = (t: number) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;
const angle = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Stage {
	private renderer: WebGLRenderer;
	private scene = new Scene();
	private camera = new PerspectiveCamera(26, 1, 0.5, 400);
	private sun = new DirectionalLight('#fff6e8', 2.3);
	private shell = new Group();
	private sides: Partial<Record<Side, Group>> = {};
	private things = new Group();
	private glow = new Group();
	private batches: Batch[] = [];
	private old = new Map<string, Matrix4>();
	private view: View | null = null;
	private selected: ThingId | null = null;
	private hovered: ThingId | null = null;

	private matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
	private gloss = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.08 });
	private mark = new MeshBasicMaterial({ color: '#00a3ad', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
	/* Рядом стоят два товара: подсветка слабее, чтобы было видно, где какой */
	private hint = this.mark.clone();
	private cap = new MeshStandardMaterial({ color: TOP, roughness: 0.7 });
	/* Ручка двери: на опущенной стене торчала бы точкой */
	private handle = new MeshStandardMaterial({ color: TOP, roughness: 0.5 });
	private slab = new MeshStandardMaterial({ color: '#e3e8e8', roughness: 0.9 });
	private glass = new MeshStandardMaterial({ color: '#a9dcea', roughness: 0.1, transparent: true, opacity: 0.55, side: DoubleSide });
	private frameMat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
	private wall = new MeshStandardMaterial({ color: '#f4f2ed', roughness: 0.92 });
	private floors: Record<'laminate' | 'tile' | 'none', MeshStandardMaterial> = {
		laminate: new MeshStandardMaterial({ map: laminate(), roughness: 0.7 }),
		tile: new MeshStandardMaterial({ map: tiles(), roughness: 0.4 }),
		none: new MeshStandardMaterial({ color: '#c3caca', roughness: 0.95 })
	};
	private paper = wallpaper();
	private wallTile = wallTiles();

	/* Камера: где стоит и куда едет */
	private azimuth = FRONT;
	private polar = 0.95;
	private zoom = 1;
	private goal = { azimuth: FRONT, polar: 0.92, zoom: 1 };
	private front = FRONT;
	private centre = new Vector3();
	private size = { w: 1, h: 1 };
	private moved = 0;
	private born = 0;
	/* Вещи ещё едут или вырастают. Кадр мог опоздать, поэтому не по часам */
	private settling = false;
	/* Какие стены сейчас опущены */
	private down = '';
	private frameId = 0;
	private frames = 0;
	private pace = 16;
	private last = 0;
	private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	private cleanup: (() => void)[] = [];

	private canvas: HTMLCanvasElement;
	private events: StageEvents;

	constructor(canvas: HTMLCanvasElement, events: StageEvents) {
		this.canvas = canvas;
		this.events = events;
		this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		this.renderer.shadowMap.autoUpdate = false;
		this.sun.castShadow = true;
		this.sun.shadow.mapSize.set(2048, 2048);
		this.sun.shadow.radius = 4;
		this.sun.shadow.bias = -0.0006;
		this.sun.shadow.normalBias = 0.045;
		this.hint.opacity = 0.16;
		this.scene.add(new HemisphereLight('#ffffff', '#dfe6e3', 2.5), this.sun, this.sun.target, this.shell, this.things, this.glow);
		this.listen();
	}

	/* ---------- Обновление ---------- */

	show(view: View) {
		const before = this.view;
		this.view = view;
		if (before?.kind !== view.kind) {
			this.front = this.best(view.layout);
			this.setTop(this.top);
			// В новую комнату камера въезжает небольшим поворотом
			if (!this.calm) this.azimuth = this.goal.azimuth + (before ? angle(this.goal.azimuth, this.azimuth) : 0.25);
		}
		const same = before && (['floor', 'walls'] as const).every((k) => before[k] === view[k] && before.tints[k] === view.tints[k]);
		if (!same || before.layout !== view.layout) this.buildShell(view, before?.kind === view.kind);
		if (before?.layout !== view.layout) this.placeThings(view.layout, before !== null);
		this.highlight();
		this.invalidate();
	}

	private clear(group: Group, own = true) {
		group.traverse((o) => {
			if (o instanceof InstancedMesh) o.dispose();
			else if (own && o instanceof Mesh) (o.geometry as BufferGeometry).dispose();
		});
		group.clear();
	}

	private buildShell({ layout, floor, walls, tints }: View, same: boolean) {
		const was = this.sides;
		this.clear(this.shell);
		this.sides = {};
		const { w, d } = layout;
		this.centre.set(w / 2, HEIGHT * 0.3, d / 2);

		this.wall.map = walls === 'wallpaper' ? this.paper : walls === 'tile' ? this.wallTile : null;
		this.wall.color.set(walls === 'none' ? '#c9cfce' : (tints.walls ?? (walls === 'wallpaper' || walls === 'tile' ? '#ffffff' : '#f6f3ec')));
		this.wall.needsUpdate = true;
		if (floor !== 'none') this.floors[floor].color.set(tints.floor ?? '#ffffff');

		for (const room of layout.rooms) this.addFloor(room, floor);

		for (const side of ['n', 'e', 's', 'w'] as const) {
			const group = (this.sides[side] = new Group());
			// Та же комната другого размера: опущенные стены не поднимаются заново
			if (same) group.scale.y = was[side]?.scale.y ?? 1;
			this.shell.add(group);
		}
		for (const wall of layout.walls) this.addWall(wall, wall.outer ? this.sides[wall.outer]! : this.shell, wall.outer ? HEIGHT : CUT);
		this.addBacks(layout);

		const ground = new Mesh(new PlaneGeometry(w * 3 + 20, d * 3 + 20), new ShadowMaterial({ opacity: 0.13 }));
		ground.rotation.x = -FLAT;
		ground.position.set(w / 2, -0.2, d / 2);
		ground.receiveShadow = true;
		this.shell.add(ground);

		const reach = Math.hypot(w, d) / 2 + 1.5;
		this.sun.position.set(w / 2 + reach * 0.55, reach * 2.1, d / 2 + reach * 0.95);
		this.sun.target.position.set(w / 2, 0, d / 2);
		const cam = this.sun.shadow.camera;
		[cam.left, cam.right, cam.top, cam.bottom, cam.near, cam.far] = [-reach, reach, reach, -reach, 0.1, reach * 5];
		cam.updateProjectionMatrix();
	}

	private box(w: number, h: number, d: number, x: number, y: number, z: number, material: Material, parent: Group, shadow = false) {
		const geometry = new BoxGeometry(w, h, d);
		// Рисунок в метрах от угла дома: на соседних кусках стены полосы совпадают
		const [pos, uv, normal] = [geometry.getAttribute('position'), geometry.getAttribute('uv'), geometry.getAttribute('normal')];
		for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.abs(normal.getX(i)) > 0.5 ? pos.getZ(i) + z : pos.getX(i) + x, Math.abs(normal.getY(i)) > 0.5 ? pos.getZ(i) + z : pos.getY(i) + y + h / 2);
		const mesh = new Mesh(geometry, material);
		mesh.position.set(x, y + h / 2, z);
		mesh.receiveShadow = true;
		mesh.castShadow = shadow;
		parent.add(mesh);
		return mesh;
	}

	private addFloor(room: Room, floor: FloorFinish) {
		const wet = room.kind === 'bath';
		const material = this.floors[wet && floor !== 'none' ? 'tile' : floor];
		// Санузел гостиницы лежит внутри номера: его пол чуть выше
		const lift = wet ? 0.004 : 0;
		this.box(room.w, 0.02 + lift, room.d, room.x + room.w / 2, -0.02, room.z + room.d / 2, material, this.shell);
		this.box(room.w + 2 * THICK, 0.17, room.d + 2 * THICK, room.x + room.w / 2, -0.195, room.z + room.d / 2, this.slab, this.shell, true);
	}

	private addWall(wall: Wall, parent: Group, height: number) {
		const flat = wall.z0 === wall.z1;
		const length = flat ? wall.x1 - wall.x0 : wall.z1 - wall.z0;
		const thick = wall.outer ? THICK : INNER;
		// Наружная стена стоит за чертой комнаты, внутренняя — посередине
		const out = wall.outer === 'n' || wall.outer === 'w' ? -THICK / 2 : wall.outer ? THICK / 2 : 0;
		const extra = wall.outer ? THICK : 0;
		const piece = (from: number, to: number, y: number, h: number, material: Material, t = thick) => {
			if (to - from < 0.005 || h < 0.005) return;
			const [mid, len] = [(from + to) / 2, to - from];
			if (flat) this.box(len, h, t, wall.x0 + mid, y, wall.z0 + out, material, parent, !wall.outer);
			else this.box(t, h, len, wall.x0 + out, y, wall.z0 + mid, material, parent, !wall.outer);
		};
		let from = -extra;
		for (const o of wall.openings) {
			const half = (o.kind === 'door' ? DOOR.width : WINDOW.width) / 2;
			piece(from, o.at - half, 0, height, this.wall);
			piece(from, o.at - half, height, 0.035, this.cap, thick + 0.012);
			if (o.kind === 'window') {
				piece(o.at - half, o.at + half, 0, WINDOW.sill, this.wall);
				const top = WINDOW.sill + WINDOW.height;
				piece(o.at - half, o.at + half, top, height - top, this.wall);
				piece(o.at - half, o.at + half, height, 0.035, this.cap, thick + 0.012);
				piece(o.at - half + 0.05, o.at + half - 0.05, WINDOW.sill + 0.05, WINDOW.height - 0.1, this.glass, 0.02);
				for (const at of [-half + 0.025, 0, half - 0.025]) piece(o.at + at - 0.025, o.at + at + 0.025, WINDOW.sill, WINDOW.height, this.frameMat, 0.06);
				for (const y of [WINDOW.sill, top - 0.05]) piece(o.at - half, o.at + half, y, 0.05, this.frameMat, y === WINDOW.sill ? 0.16 : 0.06);
			} else if (wall.outer) {
				piece(o.at - half, o.at + half, DOOR.height, height - DOOR.height, this.wall);
				piece(o.at - half, o.at + half, height, 0.035, this.cap, thick + 0.012);
				piece(o.at - half + 0.03, o.at + half - 0.03, 0, DOOR.height - 0.03, this.frameMat, 0.05);
				piece(o.at + half - 0.16, o.at + half - 0.06, 1, 0.03, this.handle, 0.14);
			}
			from = o.at + half;
		}
		piece(from, length + extra, 0, height, this.wall);
		piece(from, length + extra, height, 0.035, this.cap, thick + 0.012);
	}

	/* То, что висит на срезанной перегородке, не парит в воздухе: за ним кусок стены */
	private addBacks(layout: Layout) {
		for (const spot of layout.spots) {
			if (spot.y < 1 || spot.on !== undefined || this.outer(spot, layout)) continue;
			const [w, d, h] = sizeOf(spot);
			const back = d / 2 + 0.035;
			const a = (spot.r * Math.PI) / 180;
			const flat = spot.r % 180 === 0;
			const tall = spot.y + h + 0.1 - CUT;
			this.box(flat ? w + 0.16 : INNER, tall, flat ? INNER : w + 0.16, spot.x - Math.sin(a) * back, CUT, spot.z - Math.cos(a) * back, this.wall, this.shell);
		}
	}

	/* На какой наружной стене висит вещь */
	private outer({ x, z, r }: Spot, { w, d }: Layout): Side | null {
		const near = 0.4;
		if (r === 0 && z < near) return 'n';
		if (r === 180 && z > d - near) return 's';
		if (r === 90 && x < near) return 'w';
		if (r === 270 && x > w - near) return 'e';
		return null;
	}

	private placeThings(layout: Layout, animate: boolean) {
		const now = performance.now();
		const next = new Map<string, Matrix4>();
		const groups = new Map<string, Placed[]>();
		let fresh = 0;
		for (const spot of layout.spots) {
			const list = groups.get(keyOf(spot)) ?? [];
			const key = `${keyOf(spot)}#${list.length}`;
			const to = matrixOf(spot);
			const from = this.old.get(key);
			list.push({ spot, key, from: from ?? to, to, stretch: stretchOf(spot), born: from ? null : now + Math.min(fresh++ * 14, 520) });
			groups.set(keyOf(spot), list);
			next.set(key, to);
		}
		if (this.calm) for (const list of groups.values()) for (const item of list) [item.born, item.from] = [null, item.to];
		this.old = next;
		this.moved = this.calm ? 0 : now;
		this.born = this.calm ? 0 : now + Math.min(fresh * 14, 520) + FAST;
		if (!animate && !this.calm) this.moved = 0;

		this.clear(this.things, false);
		this.batches = [...groups].map(([key, items]) => {
			const { id, of } = items[0].spot;
			const { matte, gloss } = of ? model(of.shape, of.tint) : model(id as GhostId);
			const meshes = ([[matte, this.matte], [gloss, this.gloss]] as const).flatMap(([geometry, material]) => {
				if (!geometry) return [];
				const mesh = new InstancedMesh(geometry, material, items.length);
				mesh.castShadow = mesh.receiveShadow = true;
				mesh.frustumCulled = false;
				mesh.userData = { id };
				this.things.add(mesh);
				return [mesh];
			});
			return { key, id, items, meshes };
		});
		this.pose(now);
		this.settling = true;
	}

	/* Положение вещей в этот момент. true — ещё движутся */
	private pose(now: number): boolean {
		const t = this.moved ? Math.min(1, (now - this.moved) / FAST) : 1;
		const [pos, turn, size, pos2, turn2] = [new Vector3(), new Quaternion(), new Vector3(), new Vector3(), new Quaternion()];
		const m = new Matrix4();
		for (const { items, meshes } of this.batches) {
			items.forEach((item, i) => {
				item.from.decompose(pos, turn, size);
				item.to.decompose(pos2, turn2, size);
				pos.lerp(pos2, ease(t));
				turn.slerp(turn2, ease(t));
				let scale = 1;
				if (item.born !== null) scale = now < item.born ? 0.0001 : Math.max(0.0001, spring(Math.min(1, (now - item.born) / FAST)));
				if (this.hidden(item.spot)) scale = 0.0001;
				m.compose(pos, turn, size.copy(item.stretch).multiplyScalar(scale));
				for (const mesh of meshes) mesh.setMatrixAt(i, m);
			});
			for (const mesh of meshes) {
				mesh.instanceMatrix.needsUpdate = true;
				mesh.computeBoundingSphere();
			}
		}
		for (const mesh of this.glow.children as InstancedMesh[]) {
			const batch = this.batches.find((b) => b.key === mesh.userData.key);
			const source = batch?.meshes[mesh.userData.part as number];
			if (source) mesh.instanceMatrix.copy(source.instanceMatrix);
			mesh.instanceMatrix.needsUpdate = true;
		}
		this.renderer.shadowMap.needsUpdate = true;
		return t < 1 || now < this.born;
	}

	/* Кондиционер на опущенной стене висел бы в воздухе: прячем вместе со стеной, пока его не выбрали */
	private hidden(spot: Spot): boolean {
		if (spot.y < 1 || spot.on !== undefined || !this.view || spot.id === this.selected || spot.id === this.hovered) return false;
		const side = this.outer(spot, this.view.layout);
		return side !== null && this.lowered(side);
	}

	private lowered(side: Side): boolean {
		if (this.goal.polar < 0.2) return true;
		const [x, z] = [Math.sin(this.goal.azimuth), Math.cos(this.goal.azimuth)];
		return { n: -z, s: z, w: -x, e: x }[side] > 0.05;
	}

	/* ---------- Выбор ---------- */

	select(id: ThingId | null, hover: ThingId | null) {
		if (this.selected === id && this.hovered === hover) return;
		this.selected = id;
		this.hovered = hover;
		this.highlight();
		this.pose(performance.now());
		this.invalidate();
	}

	private highlight() {
		this.clear(this.glow, false);
		for (const batch of this.batches.filter((b) => b.id === this.selected || b.id === this.hovered)) {
			const mixed = this.batches.some((b) => b.id === batch.id && b !== batch);
			batch.meshes.forEach((source, part) => {
				const mesh = new InstancedMesh(source.geometry, mixed ? this.hint : this.mark, source.count);
				mesh.instanceMatrix.copy(source.instanceMatrix);
				mesh.frustumCulled = false;
				mesh.userData = { key: batch.key, part };
				this.glow.add(mesh);
			});
		}
	}

	private hit(x: number, y: number): ThingId | null {
		const box = this.canvas.getBoundingClientRect();
		const ray = new Raycaster();
		ray.setFromCamera(new Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera);
		const found = ray.intersectObjects(this.things.children, false)[0]?.object.userData.id as string | undefined;
		return found && !(found in GHOSTS) ? (found as ThingId) : null;
	}

	/* Точки для подписей: у каждой вещи — экземпляр подальше от уже подписанных */
	anchors(ids: ThingId[]): Map<ThingId, Vector3> {
		const out = new Map<ThingId, Vector3>();
		for (const id of ids) {
			const items = this.batches.filter((b) => b.id === id).flatMap((b) => b.items.filter((i) => !this.hidden(i.spot)));
			if (!items.length) continue;
			const far = (s: Spot) => Math.min(...[...out.values()].map((p) => Math.hypot(p.x - s.x, p.z - s.z)), 1e3);
			const { spot } = items.reduce((best, item) => (far(item.spot) > far(best.spot) + 0.01 ? item : best));
			out.set(id, new Vector3(spot.x, spot.y + sizeOf(spot)[2], spot.z));
		}
		return out;
	}

	/* Точка комнаты → пиксели холста */
	project(point: Vector3): { x: number; y: number } {
		const p = point.clone().project(this.camera);
		return { x: ((p.x + 1) / 2) * this.size.w, y: ((1 - p.y) / 2) * this.size.h };
	}

	/* ---------- Камера ---------- */

	/* С какой стороны видно больше фасадов: смотреть на спинку кухни незачем */
	private best({ spots }: Layout): number {
		const seen = (azimuth: number) =>
			spots.reduce((sum, spot) => {
				const [w, , h] = sizeOf(spot);
				return sum + (spot.id in GHOSTS || spot.y >= 1 ? 0 : w * h * Math.cos((spot.r * Math.PI) / 180 - azimuth));
			}, 0);
		return seen(-FRONT) > seen(FRONT) ? -FRONT : FRONT;
	}

	turn(step: number) {
		this.goal.azimuth += step;
		this.invalidate();
	}

	get top() {
		return this.goal.polar < 0.2;
	}

	setTop(on: boolean) {
		this.goal = on ? { azimuth: 0, polar: 0.02, zoom: 1 } : { azimuth: this.front, polar: 0.92, zoom: 1 };
		this.invalidate();
	}

	zoomBy(factor: number) {
		this.goal.zoom = Math.min(3, Math.max(1, this.goal.zoom * factor));
		this.invalidate();
	}

	get zoomed() {
		return this.goal.zoom;
	}

	resize(w: number, h: number) {
		if (!w || !h) return;
		this.size = { w, h };
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.invalidate();
	}

	/* Встать так, чтобы дом целиком поместился в кадр при любом повороте */
	private aim() {
		const { w, d } = this.view!.layout;
		const dir = new Vector3(Math.sin(this.polar) * Math.sin(this.azimuth), Math.cos(this.polar), Math.sin(this.polar) * Math.cos(this.azimuth));
		const up = this.polar < 0.1 ? new Vector3(-Math.sin(this.azimuth), 0, -Math.cos(this.azimuth)) : UP;
		const right = new Vector3().crossVectors(up, dir).normalize();
		const top = new Vector3().crossVectors(dir, right);
		// Сверху смотрим почти без перспективы: иначе шкафы заваливаются наружу
		this.camera.fov = 7 + 19 * Math.min(1, this.polar / 0.6);
		const tanV = Math.tan((this.camera.fov * Math.PI) / 360);
		const tanH = tanV * this.camera.aspect;
		// Подписи занимают место сверху, поэтому поля неодинаковые
		const [padX, padTop, padBottom] = [1.06, 1.16, 1.04];
		// Середина кадра: по крайним углам дома, а не по центру пола. Угол высокий, пока стоит
		// хотя бы одна из двух его стен
		const tall = (side: Side) => this.sides[side]?.scale.y ?? 1;
		const corners: Vector3[] = [];
		for (const x of [-0.1, w + 0.1])
			for (const z of [-0.1, d + 0.1]) {
				const height = HEIGHT * Math.max(tall(x < 0 ? 'w' : 'e'), tall(z < 0 ? 'n' : 's'));
				for (const y of [-0.2, height]) corners.push(new Vector3(x, y, z).sub(this.centre));
			}
		let distance = 0;
		let [shiftX, shiftY] = [0, 0];
		for (let pass = 0; pass < 3; pass++) {
			let [need, minX, maxX, minY, maxY] = [0, Infinity, -Infinity, Infinity, -Infinity];
			for (const c of corners) {
				const [x, y, z] = [c.dot(right) - shiftX, c.dot(top) - shiftY, c.dot(dir)];
				need = Math.max(need, (Math.abs(x) * padX) / tanH + z, (Math.abs(y) * (y > 0 ? padTop : padBottom)) / tanV + z);
			}
			distance = need;
			for (const c of corners) {
				const depth = distance - c.dot(dir);
				const [x, y] = [(c.dot(right) - shiftX) / depth, (c.dot(top) - shiftY) / depth];
				[minX, maxX, minY, maxY] = [Math.min(minX, x), Math.max(maxX, x), Math.min(minY, y), Math.max(maxY, y)];
			}
			shiftX += ((minX + maxX) / 2) * distance;
			shiftY += ((minY + maxY) / 2) * distance;
		}
		const target = this.centre.clone().addScaledVector(right, shiftX).addScaledVector(top, shiftY);
		this.camera.up.copy(up);
		this.camera.position.copy(target).addScaledVector(dir, distance / this.zoom);
		this.camera.lookAt(target);
		this.camera.near = Math.max(0.5, distance / this.zoom - 80);
		this.camera.far = distance + 120;
		this.camera.updateProjectionMatrix();
		this.camera.updateMatrixWorld();
	}

	invalidate() {
		if (!this.frameId) this.frameId = requestAnimationFrame(this.tick);
	}

	/* Слабое устройство: вместо плавного движения — сразу готовый вид, и точек вдвое меньше.
	   Первые кадры не в счёт: в них собираются шейдеры */
	private measure(gap: number) {
		if (this.calm || ++this.frames < 4) return;
		this.pace = this.pace * 0.75 + gap * 0.25;
		if (this.frames < 9 || this.pace < 60) return;
		this.calm = true;
		this.moved = this.born = 0;
		for (const { items } of this.batches) for (const item of items) [item.born, item.from] = [null, item.to];
		this.settling = true;
		this.renderer.setPixelRatio(1);
		this.renderer.setSize(this.size.w, this.size.h, false);
	}

	private tick = (now: number) => {
		this.frameId = 0;
		if (!this.view) return;
		if (this.last) this.measure(now - this.last);
		const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
		const k = this.calm ? 1 : 1 - Math.exp(-dt * 9);
		const turn = angle(this.azimuth, this.goal.azimuth);
		const [tilt, near] = [this.goal.polar - this.polar, this.goal.zoom - this.zoom];
		this.azimuth += turn * k;
		this.polar += tilt * k;
		this.zoom += near * k;
		let moving = Math.abs(turn) > 0.0008 || Math.abs(tilt) > 0.0008 || Math.abs(near) > 0.002;

		for (const side of ['n', 'e', 's', 'w'] as const) {
			const group = this.sides[side];
			if (!group) continue;
			const want = this.lowered(side) ? LOW : 1;
			const left = want - group.scale.y;
			if (Math.abs(left) > 0.002) moving = true;
			group.scale.y = this.last && !this.calm ? group.scale.y + left * k : want;
			for (const part of group.children as Mesh[]) if (part.material === this.handle) part.visible = group.scale.y > 0.5;
		}
		// Тени и положение вещей пересчитываем, только если что-то из них изменилось
		const lowered = (['n', 'e', 's', 'w'] as const).filter((side) => this.lowered(side)).join('');
		if (this.settling || lowered !== this.down) {
			this.down = lowered;
			this.settling = this.pose(now);
			moving ||= this.settling;
		}

		this.last = moving ? now : 0;
		this.aim();
		this.renderer.render(this.scene, this.camera);
		this.events.frame();
		if (moving) this.invalidate();
	};

	/* ---------- Мышь и палец ---------- */

	private listen() {
		const { canvas } = this;
		const on = <K extends keyof HTMLElementEventMap>(type: K, run: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
			canvas.addEventListener(type, run, options);
			this.cleanup.push(() => canvas.removeEventListener(type, run, options));
		};
		const down = new Map<number, { x: number; y: number }>();
		let path = 0;
		let gap = 0;
		const spread = () => {
			const [a, b] = [...down.values()];
			return Math.hypot(a.x - b.x, a.y - b.y);
		};
		on('pointerdown', (e) => {
			if (e.button !== 0) return;
			down.set(e.pointerId, { x: e.clientX, y: e.clientY });
			canvas.setPointerCapture(e.pointerId);
			if (down.size === 1) path = 0;
			if (down.size === 2) gap = spread();
		});
		on('pointermove', (e) => {
			const from = down.get(e.pointerId);
			if (!from) {
				if (e.pointerType === 'mouse') this.events.hover(this.hit(e.clientX, e.clientY));
				return;
			}
			const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
			down.set(e.pointerId, { x: e.clientX, y: e.clientY });
			path += Math.abs(dx) + Math.abs(dy);
			if (down.size === 2) {
				const now = spread();
				if (gap) this.zoomBy(now / gap);
				gap = now;
				return;
			}
			if (path < 5) return;
			this.goal.azimuth -= dx * 0.008;
			// Пальцем вверх и вниз листают страницу, наклон меняет только мышь
			if (e.pointerType === 'mouse' && !this.top) this.goal.polar = Math.min(1.25, Math.max(0.35, this.goal.polar - dy * 0.005));
			this.invalidate();
		});
		const lift = (e: PointerEvent) => {
			if (!down.delete(e.pointerId)) return;
			if (e.type === 'pointerup' && path < 6 && !down.size) this.events.pick(this.hit(e.clientX, e.clientY));
		};
		on('pointerup', lift);
		on('pointercancel', lift);
		on('pointerleave', (e) => e.pointerType === 'mouse' && this.events.hover(null));
		// Колесо листает страницу; приближает щипок на тачпаде или колесо с Ctrl
		on('wheel', (e) => {
			if (!e.ctrlKey && !e.metaKey) return;
			e.preventDefault();
			this.zoomBy(Math.exp(-e.deltaY * 0.01));
		}, { passive: false });
		// Телефон может отобрать видеопамять у фоновой вкладки: вернёт — рисуем заново
		const lost = (e: Event) => e.preventDefault();
		const restored = () => {
			this.renderer.shadowMap.needsUpdate = true;
			this.invalidate();
		};
		canvas.addEventListener('webglcontextlost', lost);
		canvas.addEventListener('webglcontextrestored', restored);
		this.cleanup.push(() => {
			canvas.removeEventListener('webglcontextlost', lost);
			canvas.removeEventListener('webglcontextrestored', restored);
		});
	}

	destroy() {
		cancelAnimationFrame(this.frameId);
		this.view = null;
		for (const off of this.cleanup) off();
		this.clear(this.shell);
		this.clear(this.things, false);
		this.clear(this.glow, false);
		this.floors.laminate.map?.dispose();
		this.floors.tile.map?.dispose();
		this.paper.dispose();
		this.wallTile.dispose();
		for (const material of [this.matte, this.gloss, this.mark, this.hint, this.cap, this.handle, this.slab, this.glass, this.frameMat, this.wall, ...Object.values(this.floors)]) material.dispose();
		this.renderer.dispose();
	}
}
