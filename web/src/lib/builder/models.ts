import { BufferAttribute, Color, CylinderGeometry, Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GhostId, Shape as ShapeId } from './things.ts';

/* Модели вещей из простых тел: размеры настоящие, в метрах, низ на y = 0, перёд на +z.
   Каждая модель — одна или две сетки с цветом в вершинах: матовая и глянцевая */

interface Look {
	/* Скругление рёбер */
	r?: number;
	gloss?: boolean;
	rx?: number;
	ry?: number;
	rz?: number;
}

const OAK = '#cf9f63';
const OAK2 = '#b98448';
const PINE = '#dcb884';
const GRAPHITE = '#3a4149';
const BLACK = '#22272d';
const WHITE = '#f3f5f5';
const PALE = '#dfe4e5';
const STEEL = '#b9c1c7';
const GLASS = '#131a21';
const CLOTH = '#8d98a1';
const CLOTH2 = '#a5afb7';
const OLIVE = '#8b9263';
/* Чего нет в каталоге: сантехника, подушки, книги */
const GHOST = '#cdd6d8';

class Shape {
	matte: BufferGeometry[] = [];
	gloss: BufferGeometry[] = [];
	private paint: Map<string, string>;
	/* paint — чем заменить цвета модели, если это другой товар */
	constructor(paint: Map<string, string>) {
		this.paint = paint;
	}

	private add(geometry: BufferGeometry, color: string, x: number, y: number, z: number, { gloss, rx = 0, ry = 0, rz = 0 }: Look) {
		geometry.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)));
		const { r, g, b } = new Color(this.paint.get(color) ?? color);
		const count = geometry.getAttribute('position').count;
		const colors = new Float32Array(count * 3);
		for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
		geometry.setAttribute('color', new BufferAttribute(colors, 3));
		geometry.deleteAttribute('uv');
		(gloss ? this.gloss : this.matte).push(geometry);
		return this;
	}

	/* Брусок: ширина, высота, глубина; x и z — середина, y — низ */
	box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, look: Look = {}) {
		const r = Math.min(look.r ?? 0.008, w / 2.05, h / 2.05, d / 2.05);
		const geometry = new RoundedBoxGeometry(w, h, d, r > 0.02 ? 3 : 1, r);
		return this.add(geometry.index ? geometry.toNonIndexed() : geometry, color, x, y + h / 2, z, look);
	}

	/* Цилиндр: радиус, высота; top — радиус сверху */
	tube(r: number, h: number, x: number, y: number, z: number, color: string, look: Look & { top?: number; sides?: number } = {}) {
		return this.add(new CylinderGeometry(look.top ?? r, r, h, look.sides ?? 16).toNonIndexed(), color, x, y + h / 2, z, look);
	}
}

const legs = (s: Shape, w: number, d: number, h: number, t: number, color: string) => {
	for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(t, h, t, (x * (w - t)) / 2, 0, (z * (d - t)) / 2, color);
};
const FLAT = Math.PI / 2;

const DRAW: Record<ShapeId | GhostId, (s: Shape) => void> = {
	/* Угловой диван: спинка вдоль стены, угол выдвинут вперёд */
	f01(s) {
		s.box(2.76, 0.2, 0.92, 0, 0.08, -0.42, CLOTH, { r: 0.04 });
		s.box(0.94, 0.2, 0.92, -0.91, 0.08, 0.4, CLOTH, { r: 0.04 });
		s.box(2.8, 0.62, 0.22, 0, 0.26, -0.79, CLOTH, { r: 0.07 });
		s.box(0.2, 0.5, 1.02, 1.3, 0.1, -0.39, CLOTH, { r: 0.07 });
		s.box(0.18, 0.5, 1.72, -1.31, 0.1, -0.02, CLOTH, { r: 0.07 });
		s.box(0.8, 0.18, 1.5, -0.81, 0.27, 0.08, CLOTH2, { r: 0.06 });
		for (const x of [0.02, 0.8]) s.box(0.77, 0.18, 0.72, x, 0.27, -0.32, CLOTH2, { r: 0.06 });
		for (const x of [-0.78, 0.02, 0.8]) s.box(0.74, 0.36, 0.16, x, 0.44, -0.6, CLOTH2, { r: 0.07, rx: -0.16 });
		for (const [x, z] of [[-1.25, 0.8], [-0.55, 0.8], [1.3, 0], [1.3, -0.8], [-1.25, -0.8]]) s.box(0.05, 0.08, 0.05, x, 0, z, BLACK);
	},
	f02(s) {
		s.box(1.7, 1.05, 0.1, 0, 0, -1, '#b7a48c', { r: 0.03 });
		for (const x of [-0.42, 0.42]) s.box(0.8, 0.5, 0.05, x, 0.5, -0.94, '#c9b8a2', { r: 0.03 });
		for (const x of [-0.83, 0.83]) s.box(0.04, 0.24, 2, x, 0.1, 0.02, PINE);
		s.box(1.7, 0.24, 0.04, 0, 0.1, 1.03, PINE);
		s.box(1.62, 0.03, 1.98, 0, 0.27, 0.02, PINE);
		for (const x of [-0.78, 0.78]) s.box(0.07, 0.12, 0.07, x, 0, 0.98, OAK2);
	},
	f10(s) {
		s.box(1.6, 0.24, 2, 0, 0, 0, '#fbfbf9', { r: 0.06 });
		s.box(1.605, 0.03, 2.005, 0, 0.105, 0, '#9fc9cb', { r: 0.01 });
		for (const x of [-0.39, 0.39]) s.box(0.64, 0.12, 0.42, x, 0.22, -0.72, GHOST, { r: 0.055, rx: 0.12 });
	},
	f03(s) {
		s.box(2.08, 2.26, 0.54, 0, 0.02, -0.02, '#d6c2a0');
		s.box(2.1, 0.06, 0.6, 0, 0, 0, '#c2ab86');
		s.box(2.1, 0.05, 0.6, 0, 2.25, 0, '#c2ab86');
		for (const x of [-0.7, 0.7]) s.box(0.685, 2.17, 0.02, x, 0.07, 0.26, '#e4d5b9');
		s.box(0.685, 2.17, 0.02, 0, 0.07, 0.275, '#c5d8de', { gloss: true });
		for (const x of [-0.35, 0.35]) s.box(0.02, 2.17, 0.03, x, 0.07, 0.28, STEEL, { gloss: true });
	},
	f04(s) {
		s.box(1.4, 0.04, 0.8, 0, 0.71, 0, OAK, { r: 0.012 });
		s.box(1.2, 0.07, 0.03, 0, 0.64, -0.31, OAK2);
		s.box(1.2, 0.07, 0.03, 0, 0.64, 0.31, OAK2);
		for (const x of [-0.62, 0.62]) for (const z of [-0.32, 0.32]) s.box(0.06, 0.71, 0.06, x, 0, z, OAK2);
	},
	f05(s) {
		for (let i = 0; i < 5; i++) {
			const a = (i * 2 * Math.PI) / 5;
			s.box(0.3, 0.035, 0.05, Math.sin(a) * 0.15, 0.06, Math.cos(a) * 0.15, BLACK, { ry: a + FLAT });
			s.tube(0.03, 0.05, Math.sin(a) * 0.29, 0, Math.cos(a) * 0.29, BLACK, { sides: 10 });
		}
		s.tube(0.028, 0.34, 0, 0.09, 0, STEEL, { gloss: true });
		s.box(0.52, 0.08, 0.5, 0, 0.44, 0.02, '#2d333a', { r: 0.035 });
		s.box(0.48, 0.56, 0.05, 0, 0.56, -0.24, '#3d454e', { r: 0.024, rx: -0.1 });
		s.box(0.06, 0.3, 0.04, 0, 0.42, -0.27, BLACK);
		s.box(0.3, 0.12, 0.05, 0, 1.08, -0.29, '#2d333a', { r: 0.024, rx: -0.1 });
		for (const x of [-0.29, 0.29]) {
			s.box(0.03, 0.2, 0.04, x, 0.47, 0, BLACK);
			s.box(0.07, 0.03, 0.26, x, 0.66, 0.02, BLACK, { r: 0.014 });
		}
	},
	f06(s) {
		s.box(0.8, 0.84, 0.4, 0, 0.06, -0.01, '#4a525b');
		for (let i = 0; i < 4; i++) {
			s.box(0.76, 0.185, 0.02, 0, 0.085 + i * 0.202, 0.195, '#5a636d');
			s.box(0.2, 0.012, 0.015, 0, 0.23 + i * 0.202, 0.21, STEEL, { gloss: true });
		}
		legs(s, 0.74, 0.36, 0.07, 0.03, BLACK);
	},
	/* Слева мойка, потом ящики, плита с духовкой и ещё одна тумба */
	f07(s) {
		s.box(2.4, 0.1, 0.52, 0, 0, -0.02, '#aab3b7');
		s.box(2.4, 0.76, 0.56, 0, 0.1, -0.02, WHITE);
		s.box(2.4, 0.035, 0.6, 0, 0.855, 0, OAK, { r: 0.01 });
		s.box(2.4, 0.5, 0.015, 0, 0.89, -0.29, '#e3ebeb');
		for (const x of [-0.9, 0.9]) {
			s.box(0.58, 0.72, 0.02, x, 0.12, 0.27, '#fbfcfc');
			s.box(0.24, 0.012, 0.02, x, 0.77, 0.285, STEEL, { gloss: true });
		}
		for (const y of [0.12, 0.37, 0.61]) {
			s.box(0.58, 0.23, 0.02, -0.3, y, 0.27, '#fbfcfc');
			s.box(0.24, 0.012, 0.02, -0.3, y + 0.17, 0.285, STEEL, { gloss: true });
		}
		s.box(0.46, 0.012, 0.38, -0.9, 0.885, 0.03, STEEL, { gloss: true });
		s.box(0.38, 0.01, 0.3, -0.9, 0.893, 0.03, '#8f999f', { gloss: true });
		s.box(2.4, 0.68, 0.33, 0, 1.47, -0.135, WHITE);
		for (const x of [-0.9, -0.3, 0.9]) s.box(0.58, 0.65, 0.015, x, 1.485, 0.037, '#fbfcfc');
		s.box(0.58, 0.4, 0.02, 0.3, 1.735, 0.037, '#fbfcfc');
		s.box(0.58, 0.22, 0.04, 0.3, 1.49, 0.04, GRAPHITE, { gloss: true });
	},
	f08(s) {
		for (const x of [-0.385, 0.385]) for (const z of [-0.16, 0.16]) s.box(0.025, 1.8, 0.025, x, 0, z, BLACK);
		for (let i = 0; i < 5; i++) s.box(0.8, 0.03, 0.35, 0, 0.12 + i * 0.4, 0, OAK);
		const books = [[1, -0.3, 6], [2, 0.02, 7], [3, -0.32, 8], [3, 0.16, 3], [4, 0.05, 5]] as const;
		for (const [shelf, from, count] of books)
			for (let i = 0; i < count; i++) s.box(0.035, 0.2 + ((i * 7) % 4) * 0.018, 0.2, from + i * 0.04, 0.15 + shelf * 0.4 - 0.4, -0.02, i % 3 === 1 ? '#a9bcc0' : GHOST, { r: 0.003 });
	},
	f09(s) {
		s.box(1.6, 0.36, 0.4, 0, 0.13, 0, OAK);
		for (const x of [-0.53, 0, 0.53]) s.box(0.5, 0.3, 0.02, x, 0.16, 0.195, x ? '#3a4149' : '#dbb079');
		legs(s, 1.5, 0.34, 0.14, 0.035, BLACK);
	},
	f11(s) {
		for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) s.tube(0.014, 0.43, x, 0, z, BLACK, { sides: 8 });
		s.box(0.48, 0.1, 0.48, 0, 0.4, 0.02, OLIVE, { r: 0.045 });
		s.box(0.46, 0.44, 0.08, 0, 0.44, -0.21, OLIVE, { r: 0.038, rx: -0.14 });
	},
	f12(s) {
		s.box(1.2, 2, 0.03, 0, 0, -0.16, WHITE);
		s.box(0.42, 2, 0.35, -0.39, 0, 0, PALE);
		s.box(0.4, 1.94, 0.015, -0.39, 0.03, 0.17, '#fbfcfc');
		s.box(0.02, 0.3, 0.02, -0.22, 0.95, 0.185, STEEL, { gloss: true });
		s.box(0.76, 0.42, 0.35, 0.21, 0, 0, WHITE);
		s.box(0.74, 0.07, 0.34, 0.21, 0.42, 0, CLOTH2, { r: 0.03 });
		s.box(0.34, 1.1, 0.012, 0.38, 0.7, -0.14, '#c5d8de', { gloss: true });
		s.box(0.78, 0.04, 0.3, 0.21, 1.86, -0.02, WHITE);
		for (const x of [-0.08, 0.02, 0.12]) s.tube(0.012, 0.07, x, 1.62, -0.11, BLACK, { rx: FLAT, sides: 8 });
	},
	t01(s) {
		s.box(0.91, 1.77, 0.64, 0, 0.02, -0.04, '#99a2a9');
		for (const x of [-0.229, 0.229]) {
			s.box(0.446, 1.73, 0.05, x, 0.04, 0.31, STEEL, { gloss: true, r: 0.014 });
			s.box(0.022, 0.8, 0.03, x > 0 ? 0.04 : -0.04, 0.6, 0.35, '#e2e7ea', { gloss: true });
		}
		s.box(0.2, 0.3, 0.012, -0.24, 0.98, 0.335, GLASS, { gloss: true });
	},
	t02(s) {
		s.box(0.6, 0.85, 0.44, 0, 0, -0.01, WHITE, { r: 0.014 });
		s.box(0.58, 0.1, 0.01, 0, 0.73, 0.21, PALE);
		s.box(0.14, 0.05, 0.012, 0.12, 0.755, 0.214, GLASS, { gloss: true });
		s.tube(0.03, 0.02, -0.12, 0.77, 0.22, STEEL, { rx: FLAT, gloss: true });
		s.tube(0.2, 0.03, 0, 0.38, 0.215, STEEL, { rx: FLAT, sides: 28, gloss: true });
		s.tube(0.155, 0.03, 0, 0.38, 0.222, '#2b3946', { rx: FLAT, sides: 28, gloss: true });
	},
	t03(s) {
		s.box(0.88, 0.3, 0.2, 0, 0, -0.01, '#fdfefe', { r: 0.035 });
		s.box(0.8, 0.035, 0.03, 0, 0.03, 0.09, '#a9b4b8', { rx: 0.4 });
		s.box(0.06, 0.02, 0.01, 0.34, 0.18, 0.092, '#27c3c4');
	},
	t04(s) {
		s.box(1.23, 0.7, 0.04, 0, 0.01, 0, BLACK, { r: 0.01 });
		s.box(1.2, 0.66, 0.006, 0, 0.035, 0.021, '#1c3a4a', { gloss: true });
		for (const x of [-0.42, 0.42]) s.box(0.03, 0.02, 0.2, x, 0, 0.02, BLACK);
	},
	t05(s) {
		s.box(0.46, 0.27, 0.33, 0, 0, 0, '#3a4149', { r: 0.012 });
		s.box(0.31, 0.21, 0.01, -0.055, 0.03, 0.166, GLASS, { gloss: true });
		s.box(0.09, 0.21, 0.01, 0.165, 0.03, 0.166, STEEL, { gloss: true });
	},
	/* Колба спереди, мотор сзади, шланг дугой и щётка на полу */
	t06(s) {
		s.box(0.24, 0.17, 0.3, 0, 0.03, -0.04, '#3f7f86', { r: 0.05 });
		s.tube(0.075, 0.2, 0, 0.09, 0.08, '#c5d8de', { rx: -0.5, sides: 24, gloss: true });
		for (const x of [-0.12, 0.12]) s.tube(0.07, 0.03, x + 0.015, 0.055, -0.1, BLACK, { rz: FLAT, sides: 24 });
		s.box(0.04, 0.03, 0.2, 0, 0.23, -0.06, BLACK, { r: 0.012 });
		s.tube(0.016, 0.24, -0.1, 0.12, 0.1, GRAPHITE, { rx: 0.7, rz: 0.3, sides: 10 });
		s.box(0.24, 0.03, 0.08, 0, 0, 0.17, GRAPHITE, { r: 0.012 });
	},
	t07(s) {
		s.box(0.59, 0.59, 0.5, 0, 0, 0, BLACK);
		s.box(0.59, 0.46, 0.02, 0, 0, 0.255, GLASS, { gloss: true });
		s.box(0.59, 0.1, 0.02, 0, 0.485, 0.255, STEEL, { gloss: true });
		s.box(0.46, 0.02, 0.03, 0, 0.42, 0.28, '#e2e7ea', { gloss: true });
	},
	t08(s) {
		s.box(0.6, 0.85, 0.56, 0, 0, -0.02, '#a8b1b7', { r: 0.01 });
		s.box(0.58, 0.72, 0.03, 0, 0.09, 0.27, STEEL, { gloss: true, r: 0.012 });
		s.box(0.4, 0.02, 0.03, 0, 0.73, 0.3, '#e2e7ea', { gloss: true });
	},
	t09(s) {
		s.tube(0.17, 0.09, 0, 0.005, 0, '#f3f5f5', { sides: 32 });
		s.tube(0.05, 0.03, 0, 0.08, -0.05, GRAPHITE, { sides: 20 });
	},
	t10(s) {
		s.tube(0.22, 0.72, 0, 0.04, 0, '#fbfcfc', { sides: 32 });
		s.tube(0.15, 0.04, 0, 0, 0, PALE, { top: 0.22, sides: 32 });
		s.tube(0.22, 0.04, 0, 0.76, 0, PALE, { top: 0.15, sides: 32 });
		s.box(0.09, 0.06, 0.02, 0, 0.14, 0.215, GRAPHITE);
	},
	t11(s) {
		s.box(0.25, 0.36, 0.22, 0, 0, -0.09, BLACK, { r: 0.015 });
		s.box(0.25, 0.13, 0.19, 0, 0.23, 0.1, BLACK, { r: 0.015 });
		s.box(0.23, 0.04, 0.19, 0, 0, 0.1, STEEL, { gloss: true });
		s.box(0.09, 0.06, 0.03, 0, 0.17, 0.12, STEEL, { gloss: true });
		s.box(0.12, 0.05, 0.01, 0, 0.27, 0.197, '#27c3c4');
	},
	t12(s) {
		s.box(0.58, 0.045, 0.5, 0, 0, 0, GLASS, { gloss: true });
		for (const [x, z, r] of [[-0.14, 0.11, 0.09], [0.14, 0.11, 0.075], [-0.14, -0.12, 0.075], [0.14, -0.12, 0.09]]) s.tube(r, 0.003, x, 0.045, z, '#59656f', { sides: 28 });
	},
	q08(s) {
		s.tube(0.022, 0.26, 0, 0, -0.06, '#dfe5e8', { gloss: true });
		s.box(0.025, 0.025, 0.18, 0, 0.245, 0.02, '#dfe5e8', { gloss: true });
		s.box(0.08, 0.018, 0.018, 0.05, 0.1, -0.06, '#dfe5e8', { gloss: true });
	},
	toilet(s) {
		s.box(0.38, 0.38, 0.17, 0, 0.4, -0.24, GHOST, { r: 0.03 });
		s.tube(0.13, 0.36, 0, 0, 0.06, GHOST, { top: 0.18, sides: 24 });
		s.tube(0.19, 0.05, 0, 0.36, 0.09, '#dbe2e4', { sides: 28 });
	},
	sink(s) {
		s.box(0.56, 0.7, 0.4, 0, 0, -0.02, GHOST, { r: 0.012 });
		s.box(0.6, 0.12, 0.46, 0, 0.7, 0, '#dbe2e4', { r: 0.03 });
		s.box(0.42, 0.01, 0.28, 0, 0.815, 0.03, '#b9c5c8');
	},
	shower(s) {
		s.box(0.9, 0.08, 0.9, 0, 0, 0, '#dbe2e4', { r: 0.02 });
		s.box(0.7, 0.01, 0.7, 0, 0.078, 0, GHOST);
		s.tube(0.014, 1.9, -0.36, 0.08, -0.36, GHOST, { sides: 8 });
		s.tube(0.1, 0.02, -0.24, 1.94, -0.24, GHOST, { sides: 20 });
		s.box(0.2, 0.014, 0.014, -0.3, 1.965, -0.3, GHOST, { ry: -FLAT / 2 });
	},
	laptop(s) {
		s.box(0.34, 0.016, 0.23, 0, 0, 0, '#c3cdd0');
		s.box(0.34, 0.22, 0.012, 0, 0.008, -0.135, '#c3cdd0', { rx: -0.25 });
		s.box(0.31, 0.19, 0.004, 0, 0.022, -0.126, '#5d7077', { rx: -0.25 });
	}
};

/* Какие цвета модели — цвет товара, а не ручек и ножек. Первый главный, остальные темнее
   или светлее его на столько же */
const SKIN: Partial<Record<ShapeId, string[]>> = {
	f01: [CLOTH, CLOTH2], f02: ['#b7a48c', '#c9b8a2'], f03: ['#e4d5b9', '#d6c2a0', '#c2ab86'], f04: [OAK, OAK2], f05: ['#3d454e', '#2d333a'], f06: ['#5a636d', '#4a525b'], f07: ['#fbfcfc', WHITE],
	f08: [OAK], f09: [OAK, '#dbb079'], f10: ['#9fc9cb'], f11: [OLIVE], f12: ['#fbfcfc', WHITE, PALE], t01: [STEEL, '#99a2a9'], t02: [WHITE, PALE], t03: ['#fdfefe'], t05: ['#3a4149'], t06: ['#3f7f86'],
	t07: [STEEL], t08: [STEEL, '#a8b1b7'], t09: ['#f3f5f5'], t10: ['#fbfcfc', PALE], t11: [BLACK], q08: ['#dfe5e8']
};
function paint(id: ShapeId | GhostId, tint?: string): Map<string, string> {
	const skin = tint ? (SKIN[id as ShapeId] ?? []) : [];
	const light = (color: string) => new Color(color).getHSL({ h: 0, s: 0, l: 0 }).l;
	return new Map(skin.map((color) => [color, `#${new Color(tint).offsetHSL(0, 0, light(color) - light(skin[0])).getHexString()}`]));
}

export interface Model {
	matte: BufferGeometry | null;
	gloss: BufferGeometry | null;
}
const made = new Map<string, Model>();

export function model(id: ShapeId | GhostId, tint?: string): Model {
	const key = `${id}${tint ?? ''}`;
	let found = made.get(key);
	if (!found) {
		const shape = new Shape(paint(id, tint));
		DRAW[id](shape);
		const join = (list: BufferGeometry[]) => (list.length ? mergeGeometries(list) : null);
		found = { matte: join(shape.matte), gloss: join(shape.gloss) };
		made.set(key, found);
	}
	return found;
}
