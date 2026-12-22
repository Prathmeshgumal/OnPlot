import { clamp, lerp, mix, random, type Painter, type Point, unproject } from '@onplot/drawings';
import { AREA, BUILDINGS, isFree, METRO_LINE, PARKS, ROADS, ROUTES, STREAMS, WATER } from './pune';
import type { Solid, Sprites } from './sprites';

export interface Palette {
  ground: string;
  road: string;
  roof: string;
  left: string;
  right: string;
  park: string;
  water: string;
}

/** Queues something to draw. reach: how far, in metres, it can be seen past its own spot. */
export type Add = (x: number, y: number, draw: () => void, reach?: number) => void;

export interface Tree {
  x: number;
  y: number;
  r: number;
  /** A few gulmohar trees flower orange-red; the rest are green. */
  bloom: boolean;
  shade: number;
}

const inside = (poly: readonly Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i]!;
    const [bx, by] = poly[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};

const metro = Array.from({ length: METRO_LINE.length - 1 }, (_, i) => [METRO_LINE[i]!, METRO_LINE[i + 1]!] as const);
const distance = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point) => {
  const [dx, dy] = [bx - ax, by - ay];
  const k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(ax + dx * k - x, ay + dy * k - y);
};
/** Road pieces by map square, so checking thousands of trees stays quick. */
const SQUARE = 50;
const pieces = new Map<string, { a: Point; b: Point; clear: number }[]>();
for (const { width, lines } of ROADS)
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const piece = { a: line[i - 1]!, b: line[i]!, clear: width / 2 + 1.6 };
      const span = (k: 0 | 1) => [Math.floor((Math.min(piece.a[k], piece.b[k]) - 8) / SQUARE), Math.floor((Math.max(piece.a[k], piece.b[k]) + 8) / SQUARE)] as const;
      const [[x0, x1], [y0, y1]] = [span(0), span(1)];
      for (let u = x0; u <= x1; u++)
        for (let v = y0; v <= y1; v++) {
          const list = pieces.get(`${u},${v}`);
          if (list) list.push(piece);
          else pieces.set(`${u},${v}`, [piece]);
        }
    }
const onRoad = (x: number, y: number) =>
  (pieces.get(`${Math.floor(x / SQUARE)},${Math.floor(y / SQUARE)}`) ?? []).some((q) => distance(x, y, q.a, q.b) < q.clear);

/** Trees just behind, under or in front of the track would poke through it. */
const underMetro = (x: number, y: number) =>
  metro.some(([a, b]) => distance(x, y, a, b) < 15);

export const TREES: readonly Tree[] = (() => {
  const rnd = random(41);
  const list: Tree[] = [];
  const plant = (x: number, y: number) => {
    if (isFree(x, y, 2.5) && !underMetro(x, y) && !onRoad(x, y)) list.push({ x, y, r: 2.3 + rnd() * 1.7, bloom: rnd() < 0.07, shade: rnd() });
  };
  // Along the main roads
  for (const { path, width } of ROUTES)
    for (let d = 8; d < path.length; d += 17) {
      const q = path.spot(d + rnd() * 5);
      for (const side of [-1, 1]) if (rnd() < 0.62) plant(q.x - q.dy * side * (width / 2 + 3.4), q.y + q.dx * side * (width / 2 + 3.4));
    }
  // In the parks and green plots
  for (const poly of PARKS) {
    const xs = poly.map((q) => q[0]);
    const ys = poly.map((q) => q[1]);
    const box = [Math.max(AREA.x0, Math.min(...xs)), Math.max(AREA.y0, Math.min(...ys)), Math.min(AREA.x1, Math.max(...xs)), Math.min(AREA.y1, Math.max(...ys))] as const;
    const n = Math.min(110, ((box[2] - box[0]) * (box[3] - box[1])) / 420);
    for (let i = 0; i < n; i++) {
      const [x, y] = [lerp(box[0], box[2], rnd()), lerp(box[1], box[3], rnd())];
      if (inside(poly, x, y)) plant(x, y);
    }
  }
  // In people's yards
  for (const b of BUILDINGS)
    if (rnd() < 0.55) plant(rnd() < 0.5 ? b.box[0] - 4 : b.box[2] + 4, lerp(b.box[1], b.box[3], rnd()));
  return list;
})();

export function drawTree(p: Painter, x: number, y: number, r: number, dark: string, light: string) {
  const { g } = p;
  const s = p.v.s;
  p.line([[x, y, 0], [x, y, r * 1.5]], '#5a4335', 0.7);
  const [px, py] = p.p(x, y, r * 1.95);
  const R = r * s;
  const blob = (dx: number, dy: number, k: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(px + dx * R, py + dy * R, R * k, 0, Math.PI * 2);
    g.fill();
  };
  if (s < 1.6) {
    blob(0, 0, 1, dark);
    blob(-0.22, -0.28, 0.6, light);
    return;
  }
  blob(0.42, 0.22, 0.72, dark);
  blob(-0.5, 0.2, 0.7, dark);
  blob(0, -0.2, 0.92, dark);
  blob(-0.5, 0.02, 0.5, light);
  blob(0.3, -0.16, 0.46, light);
  blob(-0.12, -0.52, 0.52, light);
}

/** Trees of the same kind and nearly the same size share one picture. */
const shared = new Map<string, Solid>();

export function drawStreetTree(p: Painter, sprites: Sprites, t: Tree, c: Palette) {
  const r = Math.round(t.r * 5) / 5;
  const key = `${t.bloom ? 'b' : t.shade < 0.5 ? 'd' : 'l'}${r}`;
  let solid = shared.get(key);
  if (!solid) shared.set(key, (solid = { outline: [[-r, -r], [r, -r], [r, r], [-r, r]], h: r * 3.2, pad: 0.6 }));
  sprites.draw(p, solid, () => paintTree(p, { ...t, r }, c), t.x, t.y);
}

function paintTree(p: Painter, t: Tree, c: Palette) {
  const [dark, light] = t.bloom ? ['#c4502e', '#ea7c45'] : t.shade < 0.5 ? ['#2c6b49', '#4e9c6b'] : ['#3a7547', '#76a862'];
  drawTree(p, t.x, t.y, t.r, mix(dark!, c.right, 0.34), mix(light!, c.roof, 0.3));
}

/** The map is prepared in squares of this many metres. */
const TILE = 90;
/** How far a square's contents can be seen from its middle, with the longest road pieces and shadows. */
const REACH = 75;

/** Cuts lines into short pieces, grouped by square of the map, so streets off screen can be skipped. */
function squares(lines: readonly (readonly Point[])[]) {
  const found = new Map<string, { x: number; y: number; path: Path2D }>();
  for (const line of lines) {
    let last = '';
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30);
      for (let k = 0; k < n; k++) {
        const from: Point = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)];
        const to: Point = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)];
        const [u, v] = [Math.floor((from[0] + to[0]) / 2 / TILE), Math.floor((from[1] + to[1]) / 2 / TILE)];
        const key = `${u},${v}`;
        let square = found.get(key);
        if (!square) found.set(key, (square = { x: (u + 0.5) * TILE, y: (v + 0.5) * TILE, path: new Path2D() }));
        if (last !== key) square.path.moveTo(...from);
        square.path.lineTo(...to);
        last = key;
      }
    }
  }
  return [...found.values()];
}

let ground: ReturnType<typeof prepare> | undefined;

/** Streets, parks and water as ready-made shapes, in plain metres. */
function prepare() {
  const shape = (lines: readonly (readonly Point[])[], close: boolean) => {
    const path = new Path2D();
    for (const line of lines) {
      line.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      if (close) path.closePath();
    }
    return path;
  };
  return {
    parks: shape(PARKS, true),
    water: shape(WATER, true),
    streams: shape(STREAMS, false),
    roads: ROADS.map((r) => ({ width: r.width, squares: squares(r.lines) })),
    middles: shape(ROUTES.filter((r) => !r.oneWay).map((r) => r.path.points), false),
    lanes: shape(ROUTES.filter((r) => r.oneWay && r.width > 7).map((r) => r.path.points), false),
  };
}

/** Parks and water. */
export function drawLand(p: Painter, c: Palette) {
  ground ??= prepare();
  const { parks, water, streams } = ground;
  p.ground((g) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.fillStyle = c.park;
    g.fill(parks);
    g.strokeStyle = c.water;
    g.lineWidth = 6;
    g.stroke(streams);
    g.fillStyle = c.water;
    g.fill(water);
  });
}

/** Is the river on screen? Looks at a grid of points, which is plenty for something this wide. */
export function riverInView(p: Painter, w: number, h: number) {
  ground ??= prepare();
  for (let i = 0; i <= 16; i++)
    for (let j = 0; j <= 10; j++) {
      const [x, y] = unproject(p.v, (w * i) / 16, (h * j) / 10);
      if (WATER.some((q) => inside(q, x, y))) return true;
    }
  return false;
}

/** Slow ripples down the river. */
export function drawRipples(p: Painter, t: number) {
  ground ??= prepare();
  const { water } = ground;
  p.ground((g) => {
    g.clip(water);
    g.strokeStyle = 'rgba(255,255,255,.1)';
    g.lineWidth = 1.6;
    g.setLineDash([26, 34]);
    g.lineDashOffset = -t * 5;
    g.beginPath();
    for (let k = -1100; k < 1000; k += 22) {
      g.moveTo(k, -1700);
      g.lineTo(k + 1500, 300);
    }
    g.stroke();
  });
}

export function drawStreets(p: Painter, c: Palette, flat: number, visible: (x: number, y: number, reach: number) => boolean) {
  ground ??= prepare();
  const { middles, lanes } = ground;
  const roads = ground.roads.map((r) => ({ width: r.width, near: r.squares.filter((q) => visible(q.x, q.y, REACH)) }));
  const s = p.v.s;
  p.ground((g) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // Footpaths first, then tarmac over them
    if (s > 0.8) {
      g.strokeStyle = mix(c.road, flat ? '#ffffff' : c.roof, flat ? 1 : 0.55);
      for (const r of roads)
        if (r.width > 4) {
          g.lineWidth = r.width + (r.width > 6 ? 4.4 : 2);
          for (const q of r.near) g.stroke(q.path);
        }
    }
    g.strokeStyle = c.road;
    for (const r of roads) {
      g.lineWidth = Math.max(r.width, flat * r.width * 1.25);
      for (const q of r.near) g.stroke(q.path);
    }
    if (!flat && s > 1.4) {
      g.lineCap = 'butt';
      g.strokeStyle = 'rgba(255,240,205,.5)';
      g.lineWidth = 0.32;
      g.setLineDash([4, 5]);
      g.lineDashOffset = 0;
      g.stroke(middles);
      g.strokeStyle = 'rgba(255,255,255,.34)';
      g.stroke(lanes);
      g.setLineDash([]);
    }
  });
}

let shadows: { x: number; y: number; path: Path2D; plots: Path2D }[] | undefined;

/** Building shadows falling to the right, prepared once in squares of the map. */
function prepareShadows() {
  const tiles = new Map<string, { x: number; y: number; path: Path2D; plots: Path2D }>();
  for (const b of BUILDINGS) {
    const [i, j] = [Math.floor(b.x / TILE), Math.floor(b.y / TILE)];
    const key = `${i},${j}`;
    let tile = tiles.get(key);
    if (!tile) tiles.set(key, (tile = { x: (i + 0.5) * TILE, y: (j + 0.5) * TILE, path: new Path2D(), plots: new Path2D() }));
    const { path } = tile;
    const reach = clamp(b.h * 0.42, 2, 17);
    const [dx, dy] = [reach, -reach * 0.35];
    const o = b.outline;
    // Every piece turns the same way, so overlaps do not cut holes
    o.forEach(([ax, ay], n) => {
      const [bx, by] = o[(n + 1) % o.length]!;
      const quad: Point[] = [[ax, ay], [bx, by], [bx + dx, by + dy], [ax + dx, ay + dy]];
      if ((bx - ax) * dy - (by - ay) * dx < 0) quad.reverse();
      quad.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
    });
    o.forEach(([x, y], n) => (n ? path.lineTo(x + dx, y + dy) : path.moveTo(x + dx, y + dy)));
    o.forEach(([x, y], n) => (n ? tile.plots.lineTo(x, y) : tile.plots.moveTo(x, y)));
    tile.plots.closePath();
  }
  return [...tiles.values()];
}

export function drawShadows(p: Painter, alpha: number, visible: (x: number, y: number, reach: number) => boolean) {
  if (alpha <= 0) return;
  shadows ??= prepareShadows();
  const near = shadows.filter((q) => visible(q.x, q.y, REACH));
  p.ground((g) => {
    g.fillStyle = `rgba(6,16,30,${alpha})`;
    for (const q of near) g.fill(q.path);
  });
}

/** Paved ground round each building. */
export function drawPlots(p: Painter, color: string, alpha: number, visible: (x: number, y: number, reach: number) => boolean) {
  if (alpha <= 0) return;
  shadows ??= prepareShadows();
  const near = shadows.filter((q) => visible(q.x, q.y, REACH));
  p.ground((g) => {
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = 11;
    for (const q of near) g.stroke(q.plots);
    g.globalAlpha = 1;
  });
}
