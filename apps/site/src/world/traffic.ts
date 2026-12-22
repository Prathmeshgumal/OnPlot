import type { Add, Palette } from './city';
import { drawFigure } from '@onplot/drawings';
import { clamp, mix, random, type Painter, type Point, type Point3, type Shades } from '@onplot/drawings';
import { BUS_STOPS, Frame, isFree, ROUTES, type Path } from './pune';

type Kind = 'car' | 'auto' | 'bus';

/** PMPML's three liveries: green and blue CNG buses, and white electric ones. */
const LIVERIES = [
  { body: '#2f9e5b', trim: '#e9f5ec', electric: false },
  { body: '#2f74b8', trim: '#e6eff8', electric: false },
  { body: '#f3f5f2', trim: '#3faf6c', electric: true },
] as const;
const CARS = ['#f2efe6', '#c9ced2', '#8e979e', '#d9503f', '#3b6ea8', '#f0b13a', '#2f3b45'];

interface Lane {
  path: Path;
  /** Metres to the left of the road's centre line, as India drives. */
  left: number;
  back: boolean;
  speed: number;
  gap: number;
  offset: number;
  kinds: Kind[];
}

const rnd = random(91);
const LANES: Lane[] = ROUTES.flatMap(({ path, oneWay, width }) => {
  const make = (left: number, back: boolean, slow: boolean): Lane => ({
    path,
    left,
    back,
    speed: (slow ? 7 : 9) + rnd() * 1.5,
    gap: 46,
    offset: rnd() * 46,
    // Buses and autos keep to the slower, outer lane
    kinds: Array.from({ length: 7 }, () => {
      const r = rnd();
      return slow ? (r < 0.3 ? 'bus' : r < 0.55 ? 'auto' : 'car') : r < 0.12 ? 'auto' : 'car';
    }),
  });
  if (oneWay) return width > 7 ? [make(width / 4, false, true), make(-width / 4, false, false)] : [make(0, false, true)];
  return [make(width / 4, false, true), make(width / 4, true, true)];
});

export function drawTraffic(p: Painter, add: Add, t: number, c: Palette, lit: string, visible: (x: number, y: number) => boolean) {
  LANES.forEach((lane, l) => {
    const L = lane.path.length;
    const travelled = lane.offset + lane.speed * t;
    const n = Math.floor(L / lane.gap);
    const loop = n * lane.gap;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const raw = travelled + i * lane.gap;
      const d = raw % loop;
      const at = (q: number) => lane.path.spot(lane.back ? L - q : q);
      const mid = at(d);
      if (!visible(mid.x, mid.y)) continue;
      const kind = lane.kinds[(i + l) % lane.kinds.length]!;
      const reach = kind === 'bus' ? 4.5 : 1.4;
      const [q0, q1] = [at(Math.max(0, d - reach)), at(Math.min(L, d + reach))];
      const m = Math.hypot(q1.x - q0.x, q1.y - q0.y) || 1;
      const [dx, dy] = [(q1.x - q0.x) / m, (q1.y - q0.y) / m];
      const f = new Frame({ x: (q0.x + q1.x) / 2 + dy * lane.left, y: (q0.y + q1.y) / 2 - dx * lane.left, dx, dy });
      const seed = i * 7 + l * 3;
      add(f.o.x, f.o.y, () => (kind === 'bus' ? drawBus(p, f, seed, lit) : kind === 'auto' ? drawAuto(p, f) : drawSaloon(p, f, seed)), 12);
    }
  });
  if (p.v.s > 1.1) for (const stop of SHELTERS) add(stop.f.o.x, stop.f.o.y, () => drawShelter(p, stop.f, stop.seed, c, lit), 10);
}

const wallStrip = (a: Point, b: Point, k0: number, k1: number, z0: number, z1: number): Point3[] => {
  const on = (k: number, z: number): Point3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z];
  return [on(k0, z0), on(k1, z0), on(k1, z1), on(k0, z1)];
};
const dim = (q: string): Shades => [mix(q, '#ffffff', 0.14), mix(q, '#10202c', 0.1), mix(q, '#10202c', 0.26)];

function wheels(p: Painter, f: Frame, side: number, us: readonly number[], r: number) {
  if (p.v.s < 1.8) return;
  for (const u of us) {
    const disc = (R: number, color: string) => {
      const rim: Point3[] = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * 2 * Math.PI;
        return [...f.at(u + Math.cos(a) * R, side), r + Math.sin(a) * R];
      });
      p.poly(rim, color);
    };
    disc(r, '#15181b');
    disc(r * 0.48, '#aab2b7');
  }
}

/** A 12 metre city bus. */
function drawBus(p: Painter, f: Frame, seed: number, lit: string) {
  const s = p.v.s;
  const { body, trim, electric } = LIVERIES[seed % LIVERIES.length]!;
  const [L, W] = [5.9, 1.3];
  const paint = dim(body);
  const edge = dim(trim);
  const front = f.o;
  p.prism(f.rect(-L, L, -W, W), 0.42, 2.75, [edge[0], paint[1], paint[2]], [], (a, b, color) => {
    const right = color === paint[2];
    const second = right ? edge[2] : edge[1];
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (n > 5) {
      // Long side: windows, doors, stripe and name
      p.poly(wallStrip(a, b, 0, 1, 2.75, 3.17), second);
      p.poly(wallStrip(a, b, 0, 1, 1.18, 1.36), second);
      p.poly(wallStrip(a, b, 0.015, 0.985, 1.55, 2.62), '#26333d');
      if (s < 1.8) return;
      const panes: Point3[][] = [];
      for (let i = 0; i < 7; i++) if (i !== 1 && i !== 5) panes.push(wallStrip(a, b, (i + 0.16) / 7, (i + 0.9) / 7, 1.68, 2.52));
      p.quads(panes, mix(lit, '#7f9fae', 0.45));
      p.quads([1, 5].map((i) => wallStrip(a, b, (i + 0.18) / 7, (i + 0.86) / 7, 0.6, 2.55)), '#8fb0bd');
      p.quads([1, 5].map((i) => wallStrip(a, b, (i + 0.5) / 7, (i + 0.54) / 7, 0.6, 2.55)), '#26333d');
      if (s > 4) p.text('PMPML', wallStrip(a, b, 0.6, 0.6, 0, 0)[0]!.slice(0, 2) as Point, wallStrip(a, b, 0.42, 0.42, 0, 0)[0]!.slice(0, 2) as Point, 0.85, 0.52, electric ? '#1f7d49' : '#ffffff');
      return;
    }
    // Front or back: is this side facing the way the bus is going?
    const ahead = (a[0] + b[0]) / 2 - front.x;
    const aheadY = (a[1] + b[1]) / 2 - front.y;
    const leading = ahead * front.dx + aheadY * front.dy > 0;
    p.poly(wallStrip(a, b, 0.06, 0.94, leading ? 1.25 : 1.7, 2.6), leading ? '#2b3b46' : '#33434d');
    p.poly(wallStrip(a, b, 0.14, 0.86, 2.7, 3.08), '#1a1d20');
    if (s > 1.8) p.poly(wallStrip(a, b, 0.2, 0.8, 2.78, 3), leading ? '#ffa336' : '#7a3f1a');
    const lamp = leading ? '#fff3c9' : '#ff5a4a';
    p.quads([wallStrip(a, b, 0.06, 0.24, 0.75, 1.02), wallStrip(a, b, 0.76, 0.94, 0.75, 1.02)], lamp);
  });
  wheels(p, f, f.near * W, [-3.7, 3.5], 0.52);
  // Air conditioning on top, or batteries on the electric ones
  p.prism(f.rect(electric ? -4.4 : -1.6, electric ? 1.4 : 1.6, -0.9, 0.9), 3.17, 0.36, dim(electric ? '#e4e9e6' : '#cfd6d8'));
}

function drawAuto(p: Painter, f: Frame) {
  p.prism(f.rect(-1.35, 1.25, -0.66, 0.66), 0.3, 0.75, dim('#23282c'), [], (a, b) => {
    p.poly(wallStrip(a, b, 0, 1, 0.86, 1.05), '#f3c22f');
  });
  p.prism(f.rect(-1.25, 0.55, -0.6, 0.6), 1.05, 0.62, ['#3a4046', '#2b3035', '#22272b']);
  p.prism(f.rect(-1.38, 0.75, -0.68, 0.68), 1.67, 0.26, dim('#f3c22f'));
  wheels(p, f, f.near * 0.66, [-0.9], 0.3);
}

function drawSaloon(p: Painter, f: Frame, seed: number) {
  const paint = dim(CARS[seed % CARS.length]!);
  p.prism(f.rect(-2.05, 2.05, -0.88, 0.88), 0.3, 0.72, paint);
  const cabin = f.rect(-1.5, 0.95, -0.76, 0.76);
  p.prism(cabin, 1.02, 0.56, [paint[0], '#2e3d48', '#22303a']);
  if (p.v.s < 2) return;
  for (const [u, color] of [[2.06, '#fff3c9'], [-2.06, '#ff5a4a']] as const) {
    if (Math.sign(u) * (f.o.dx + f.o.dy) < 0) continue;
    for (const v of [-0.62, 0.62]) {
      const [x, y] = p.p(...f.at(u, v), 0.72);
      p.g.fillStyle = color;
      p.g.beginPath();
      p.g.arc(x, y, p.v.s * 0.15, 0, Math.PI * 2);
      p.g.fill();
    }
  }
  wheels(p, f, f.near * 0.88, [-1.3, 1.3], 0.32);
}

/** Shelters at the real bus stops, beside the nearest main road. */
const SHELTERS = BUS_STOPS.flatMap(([x, y], seed) => {
  let best: { gap: number; f: Frame; width: number } | undefined;
  for (const { path, width } of ROUTES) {
    const { d, gap } = path.nearest(x, y);
    if (!best || gap < best.gap) best = { gap, f: new Frame(path.spot(d)), width };
  }
  if (!best || best.gap > 30) return [];
  const { f, width } = best;
  const { x: ox, y: oy, dx, dy } = f.o;
  const side = Math.sign((x - ox) * -dy + (y - oy) * dx) || 1;
  const [sx, sy] = f.at(0, side * (width / 2 + 3));
  if (!isFree(sx, sy, 2)) return [];
  // Turn it so its open side looks at the road
  return [{ f: new Frame({ x: sx, y: sy, dx: dx * side, dy: dy * side }), seed }];
});

function drawShelter(p: Painter, f: Frame, seed: number, c: Palette, lit: string) {
  const s = p.v.s;
  const steel: Shades = [mix('#e9eef0', c.roof, 0.2), mix('#c2cbd0', c.left, 0.2), mix('#a5b0b6', c.right, 0.2)];
  const back = () => {
    const [a, b] = [f.at(-3.4, 1.1), f.at(3.4, 1.1)];
    p.poly(wallStrip(a, b, 0, 0.72, 0.5, 2.3), 'rgba(196,226,232,.45)');
    p.poly(wallStrip(a, b, 0.76, 1, 0.4, 2.4), lit);
  };
  const people = () => {
    if (s < 1.6) return;
    [-1.8, 0.3].forEach((u, i) => {
      const [px, py] = p.p(...f.at(u, 0), 0);
      drawFigure(p.g, px, py, clamp(s * 0.6, 1, 28), { job: 'phone', t: i + seed, face: i ? 1 : -1, vest: ['#e8574a', '#5b9bd5', '#8f6fc4', '#ffb03b'][(seed + i) % 4]!, skin: '#a9673f' });
    });
  };
  // The panel is behind the people, or in front, depending on which way it faces
  if (f.near > 0) people();
  back();
  if (f.near < 0) people();
  for (const u of [-3.3, 3.3]) p.prism(f.rect(u - 0.1, u + 0.1, 0.9, 1.1), 0, 2.5, steel);
  p.prism(f.rect(-3.8, 3.8, -1, 1.4), 2.5, 0.2, steel);
}
