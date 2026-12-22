import { clamp, random, type Point } from '@onplot/drawings';
import { SITES } from './people';
import * as data from './pune.data';

/** The real streets around Balewadi, Pune, read once from pune.data.ts. */
export const AREA = data.AREA;

export const parseLine = (text: string): Point[] => {
  const n = text.trim().split(' ').map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2]!, n[i * 2 + 1]!]);
};
const rows = (text: string) => text.trim().split('\n').filter(Boolean);

export type Kind = 'o' | 'a' | 'h' | 's' | 'c';

export interface Building {
  kind: Kind;
  outline: Point[];
  /** Sides inside a building that was cut into parts. */
  hidden: number[];
  x: number;
  y: number;
  h: number;
  storeys: number;
  box: readonly [x0: number, y0: number, x1: number, y1: number];
  /** Fixed per building, for differences in style. */
  seed: number;
  /** Counts the parts of a building that was cut up; 0 for the first or only one. */
  part: number;
  /** The outline pulled in, for the parapet; missing on odd shapes. */
  inner?: Point[];
}

export const STOREY = 3.4;

/** Would a tall building here hide a building site from the viewer? */
const mustStayLow = (x: number, y: number) =>
  SITES.some((s) => {
    const [a, b] = [x - s.x, y - s.y];
    return a + b > 0 && a + b < 190 && Math.abs(a - b) < 120;
  });

const rnd = random(23);
let whole: Building[] = [];

export const BUILDINGS: readonly Building[] = rows(data.BUILDINGS).map((row) => {
  const [head, cut] = row.split(' |');
  const [tag, ...rest] = head!.split(' ');
  const steps = parseLine(rest.join(' '));
  const outline: Point[] = [];
  for (const [dx, dy] of steps) {
    const last = outline.at(-1);
    outline.push(last ? [last[0] + dx, last[1] + dy] : [dx, dy]);
  }
  const hidden = cut ? cut.split(' ').map(Number) : [];
  const xs = outline.map((q) => q[0]);
  const ys = outline.map((q) => q[1]);
  const x = xs.reduce((a, b) => a + b) / xs.length;
  const y = ys.reduce((a, b) => a + b) / ys.length;
  const kind = tag![0] as Kind;
  const real = Number(tag!.slice(1));
  const storeys = mustStayLow(x, y) ? Math.min(real, 3) : real;
  const inner =
    hidden.length === 0 && outline.length <= 8
      ? outline.map(([a, b]): Point => {
          const k = clamp(1.1 / Math.hypot(a - x, b - y), 0, 0.3);
          return [a + (x - a) * k, b + (y - b) * k];
        })
      : undefined;
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  // Parts of one building follow each other and touch
  const same =
    hidden.length > 0 &&
    whole.some((b) => b.hidden.length > 0 && b.kind === kind && box[0] < b.box[2] + 2 && box[2] > b.box[0] - 2 && box[1] < b.box[3] + 2 && box[3] > b.box[1] - 2);
  if (!same) whole = [];
  const building: Building = {
    kind,
    outline,
    hidden,
    x,
    y,
    storeys,
    h: storeys * STOREY + (kind === 's' ? 2 : 0.8),
    box,
    seed: whole[0]?.seed ?? Math.floor(rnd() * 1000),
    part: whole.length,
    inner,
  };
  whole.push(building);
  return building;
});

export const ROADS = Object.entries(data.ROADS).map(([width, text]) => ({
  width: Number(width),
  lines: rows(text).map(parseLine),
}));
export const PARKS = rows(data.PARKS).map(parseLine);
export const WATER = rows(data.WATER).map(parseLine);
export const STREAMS = rows(data.STREAMS).map(parseLine);
export const METRO_LINE = parseLine(data.METRO);
export const BUS_STOPS = parseLine(data.BUS_STOPS);

/** A place on a path, and which way it heads there. */
export interface Spot {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export class Path {
  private at: number[] = [0];

  constructor(readonly points: readonly Point[]) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      this.at.push(this.at[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
  }

  get length() {
    return this.at.at(-1)!;
  }

  spot(d: number): Spot {
    let lo = 1;
    let hi = this.at.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.at[mid]! < d) lo = mid + 1;
      else hi = mid;
    }
    const [a, b] = [this.points[lo - 1]!, this.points[lo]!];
    const n = this.at[lo]! - this.at[lo - 1]! || 1;
    const k = clamp((d - this.at[lo - 1]!) / n);
    const [dx, dy] = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx, dy };
  }

  nearest(x: number, y: number): { d: number; gap: number } {
    let best = { d: 0, gap: Infinity };
    for (let d = 0; d < this.length; d += 3) {
      const q = this.spot(d);
      const gap = Math.hypot(q.x - x, q.y - y);
      if (gap < best.gap) best = { d, gap };
    }
    return best;
  }
}

/** Measures forwards (u) and to the right (v) of a place on a path. */
export class Frame {
  /** Which side, right (1) or left (-1), faces the viewer. */
  readonly near: 1 | -1;

  constructor(readonly o: Spot) {
    this.near = o.dx - o.dy > 0 ? 1 : -1;
  }
  at(u: number, v: number): Point {
    const { x, y, dx, dy } = this.o;
    return [x + dx * u - dy * v, y + dy * u + dx * v];
  }
  rect(u0: number, u1: number, v0: number, v1: number): Point[] {
    const [a, b] = v0 < v1 ? [v0, v1] : [v1, v0];
    return [this.at(u0, a), this.at(u1, a), this.at(u1, b), this.at(u0, b)];
  }
  /** Same place, turned to face the other way. */
  get back() {
    return new Frame({ ...this.o, dx: -this.o.dx, dy: -this.o.dy });
  }
}

export interface Route {
  path: Path;
  oneWay: boolean;
  width: number;
}
export const ROUTES: readonly Route[] = rows(data.ROUTES).map((row) => {
  const [way, width, ...line] = row.split(' ');
  return { path: new Path(parseLine(line.join(' '))), oneWay: way === '1', width: Number(width) };
});

/** Anything that must stay clear of buildings and sites asks here. */
const CELL = 40;
const cells = new Map<string, Building[]>();
for (const b of BUILDINGS)
  for (let i = Math.floor((b.box[0] - 4) / CELL); i <= Math.floor((b.box[2] + 4) / CELL); i++)
    for (let j = Math.floor((b.box[1] - 4) / CELL); j <= Math.floor((b.box[3] + 4) / CELL); j++) {
      const key = `${i},${j}`;
      const list = cells.get(key);
      if (list) list.push(b);
      else cells.set(key, [b]);
    }
export const isFree = (x: number, y: number, margin: number) =>
  !SITES.some((s) => Math.hypot(x - s.x, y - s.y) < s.r + margin + 3) &&
  !(cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []).some(
    ({ box: [a, b, c, d] }) => x > a - margin && x < c + margin && y > b - margin && y < d + margin,
  );

const within = (o: readonly Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [ax, ay] = o[i]!;
    const [bx, by] = o[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};

/**
 * Is this spot behind a building? A place d metres nearer the viewer on both axes shows d metres lower
 * on screen, so a building there hides the spot when it is at least that tall.
 */
export function isHidden(x: number, y: number, z = 0): boolean {
  for (let d = 2; d < 60; d += 3) {
    const [u, v] = [x + d, y + d];
    for (const b of cells.get(`${Math.floor(u / CELL)},${Math.floor(v / CELL)}`) ?? [])
      if (b.h > z + d && u > b.box[0] && u < b.box[2] && v > b.box[1] && v < b.box[3] && within(b.outline, u, v)) return true;
  }
  return false;
}
