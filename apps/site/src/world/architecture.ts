import { type Palette } from './city';
import { lerp, mix, type Painter, type Point, type Point3, type Shades } from '@onplot/drawings';
import { STOREY, type Building } from './pune';

/** Main colour, trim, and accent, in the spirit of Pune's apartment blocks and offices. */
const APARTMENTS = [
  ['#f1e6d2', '#fffaf0', '#b9583a'],
  ['#e6d5b8', '#f8efdf', '#6d7f8c'],
  ['#e9c3a2', '#fbeee0', '#8a4b38'],
  ['#d8dcd6', '#f7f8f5', '#c98a3c'],
  ['#efd9a7', '#fff8e6', '#7a5a46'],
  ['#d9b7a0', '#f6e9df', '#4f6b70'],
] as const;
const HOUSES = ['#f0dfc0', '#e7b996', '#cfdcd2', '#f1cf9a', '#dfc7d0', '#e8e2d4', '#c9d5de'];
const GLASS = [
  ['#5f9fb4', '#dcecef'],
  ['#4f86a6', '#cfe1ea'],
  ['#6fa79e', '#e2efe9'],
] as const;

type Wall = (k: number, z: number, out?: number) => Point3;
type Quads = Point3[][];

/** Points on a wall: k runs 0 to 1 along it, z is height, out is distance in front of it. */
function wallOf(a: Point, b: Point): { on: Wall; n: number } {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const n = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [dy / n, -dx / n];
  return { n, on: (k, z, out = 0) => [a[0] + dx * k + nx * out, a[1] + dy * k + ny * out, z] };
}

const pane = (on: Wall, k0: number, k1: number, z0: number, z1: number, out = 0): Point3[] => [
  on(k0, z0, out),
  on(k1, z0, out),
  on(k1, z1, out),
  on(k0, z1, out),
];

interface Light {
  c: Palette;
  /** Colour of a lit window at this time of day. */
  lit: string;
  /** How much the time of day tints the buildings. */
  tint: number;
}

export function drawBuilding(p: Painter, b: Building, { c, lit, tint }: Light, flat: number) {
  const s = p.v.s;
  if (flat >= 1) return p.poly(b.outline.map((q): Point3 => [...q, 0]), c.roof);
  const h = b.h * (1 - flat);
  const tone = (base: string) => shades(base, c, flat > 0 ? Math.max(flat, tint) : tint);
  if (flat > 0) return p.prism(b.outline, 0, h, tone('#d9d0c4'), b.hidden);

  const detail = s > 2.3 ? 2 : s > 1.25 ? 1 : 0;
  switch (b.kind) {
    case 'o':
      return office(p, b, tone, lit, detail, c);
    case 'a':
      return apartments(p, b, tone, lit, detail);
    case 'h':
      return house(p, b, tone, lit, detail);
    case 'c':
      return school(p, b, tone, lit, detail);
    case 's':
      return shops(p, b, tone, lit, detail);
  }
}

/** Which windows are lit: scattered, but the same on every frame. */
const one = (i: number, f: number, seed: number, outOf: number) => {
  const q = Math.sin(i * 12.99 + f * 78.23 + seed * 3.71) * 43758.5;
  return (q - Math.floor(q)) * outOf < 1;
};

type Tone = (base: string) => Shades;
const shades = (base: string, c: Palette, k: number): Shades => [
  mix(mix(base, '#ffffff', 0.12), c.roof, k),
  mix(base, c.left, k),
  mix(mix(base, '#2a2a3a', 0.2), c.right, k),
];

/** A low wall round the roof, with the terrace a step below it. */
function parapet(p: Painter, b: Building, floor: string) {
  if (b.inner) p.poly(b.inner.map((q): Point3 => [...q, b.h]), floor);
}

const ring = (x: number, y: number, r: number, n = 8): Point[] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * r, y + Math.sin((i / n) * 2 * Math.PI) * r]);

/** The black water tanks on nearly every Pune roof. */
function tank(p: Painter, x: number, y: number, z: number) {
  p.box(x - 1, y - 1, 2, 2, z, 0.8, ['#cfcabf', '#a9a498', '#8b877d']);
  p.prism(ring(x, y, 1.05), z + 0.8, 1.7, ['#43484f', '#2f343a', '#23272c']);
}

function stairRoom(p: Painter, x: number, y: number, z: number, wall: Shades) {
  p.box(x - 1.9, y - 1.6, 3.8, 3.2, z, 2.6, wall);
  p.box(x - 2.2, y - 1.9, 4.4, 3.8, z + 2.6, 0.35, [wall[0], wall[0], wall[1]]);
}

function solar(p: Painter, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const v = y + i * 2.5;
    p.poly([[x, v, z + 1.3], [x + 7, v, z + 1.3], [x + 7, v + 1.9, z + 0.3], [x, v + 1.9, z + 0.3]], '#2d4a73');
    p.line([[x, v, z + 1.3], [x + 7, v, z + 1.3]], '#7fa3c7', 0.12);
  }
}

function office(p: Painter, b: Building, tone: Tone, lit: string, detail: number, c: Palette) {
  const [tint, frame] = GLASS[b.seed % GLASS.length]!;
  const banded = b.seed % 3 === 0;
  const body = tone(banded ? '#e4dfd4' : tint);
  const trim = tone(frame);
  p.prism(b.outline, 0, b.h, body, b.hidden, (a, e, color) => {
    const { on, n } = wallOf(a, e);
    if (n < 4 || !detail) return;
    const glass = banded ? mix(tone(tint)[1], '#17303f', 0.25) : mix(color, '#ffffff', 0.13);
    const [bands, lights, lines]: [Quads, Quads, Quads] = [[], [], []];
    const bays = Math.max(1, Math.round(n / 4.2));
    for (let f = 1; f < b.storeys; f++) {
      const z = f * STOREY + 0.8;
      if (banded) bands.push(pane(on, 0.02, 0.98, z + 0.7, z + 2.7));
      else lines.push(pane(on, 0, 1, z - 0.25, z + 0.15));
      if (detail > 1 || f % 2)
        for (let i = 0; i < bays; i++)
          if (one(i, f, b.seed, 6))
            lights.push(pane(on, (i + 0.08) / bays, (i + 0.92) / bays, z + 0.7, z + 2.7));
    }
    p.quads(bands, glass);
    if (!banded) {
      // A sheet of reflected sky across the glass
      p.poly([on(0.12, 4), on(0.34, 4), on(0.74, b.h - 0.6), on(0.52, b.h - 0.6)], 'rgba(255,255,255,.09)');
    }
    p.quads(lights, mix(glass, lit, 0.75));
    p.quads(lines, mix(color, trim[1], 0.6));
    if (detail > 1) {
      const fins: Quads = [];
      for (let i = 0; i <= bays; i++) fins.push(pane(on, Math.max(0, i / bays - 0.12 / n), Math.min(1, i / bays + 0.12 / n), 4, b.h));
      p.quads(fins, mix(color, trim[1], banded ? 0.35 : 0.5));
    }
    // Lobby: tall lit glass behind columns, under a thin canopy
    p.poly(pane(on, 0, 1, 0, 3.9), mix(color, '#14232c', 0.45));
    const lobby: Quads = [];
    for (let i = 0; i < bays; i++) lobby.push(pane(on, (i + 0.12) / bays, (i + 0.88) / bays, 0.2, 3.5));
    p.quads(lobby, mix(lit, color, 0.35));
    p.poly([on(0, 4.1), on(1, 4.1), on(1, 4.1, 1.4), on(0, 4.1, 1.4)], trim[0]);
    p.poly(pane(on, 0, 1, 3.75, 4.1, 1.4), trim[1]);
    // Crown
    p.poly(pane(on, 0, 1, b.h - 0.9, b.h), trim[1]);
  });
  parapet(p, b, mix(body[0], c.right, 0.35));
  const [x0, y0, x1, y1] = b.box;
  if (!detail || x1 - x0 < 14 || y1 - y0 < 12) return;
  // Big roofs: a different job for each part
  if (b.part % 3 === 1) return solar(p, lerp(x0, x1, 0.25), lerp(y0, y1, 0.3), b.h, detail > 1 ? 4 : 2);
  if (b.part % 3 === 2) return p.box(lerp(x0, x1, 0.2), lerp(y0, y1, 0.2), (x1 - x0) * 0.5, (y1 - y0) * 0.5, b.h, 0.5, tone('#7fb08a'));
  const plant = tone('#c4cbcc');
  const [x, y] = [lerp(x0, x1, 0.3), lerp(y0, y1, 0.28)];
  p.box(x, y, Math.min(9, (x1 - x0) * 0.35), 5, b.h, 2.8, plant);
  if (detail > 1) {
    for (const k of [0, 1, 2]) {
      const [u, v] = [x + 1 + k * 2.7, y + 7];
      if (v + 2 > y1 - 2 || u + 2 > x1 - 2) continue;
      p.box(u, v, 2, 2, b.h, 1.4, plant);
      p.disk(u + 1, v + 1, 0.7, b.h + 1.4);
      p.g.fillStyle = '#4f5a60';
      p.g.fill();
    }
    if (b.seed % 2 && x1 - x0 > 22) solar(p, lerp(x0, x1, 0.55), lerp(y0, y1, 0.5), b.h, 3);
  }
}

function apartments(p: Painter, b: Building, tone: Tone, lit: string, detail: number) {
  const [main, trimBase, accentBase] = APARTMENTS[b.seed % APARTMENTS.length]!;
  const [body, trim, accent] = [tone(main), tone(trimBase), tone(accentBase)];
  const stilts = b.storeys > 4;
  p.prism(b.outline, 0, b.h, body, b.hidden, (a, e, color) => {
    const { on, n } = wallOf(a, e);
    if (n < 2.6 || !detail) return;
    const right = color === body[2];
    const dark = mix(color, '#1d3040', 0.62);
    const bays = Math.max(1, Math.round(n / 3.7));
    const [glass, lights, recess, rails, slabs, shades]: Quads[] = [[], [], [], [], [], []];
    const coloured = bays > 3 ? 1 + (b.seed % (bays - 2)) : -1;
    if (coloured > 0) p.poly(pane(on, coloured / bays, (coloured + 1) / bays, 0, b.h), right ? accent[2] : accent[1]);
    for (let f = stilts ? 1 : 0; f < b.storeys; f++) {
      const z = f * STOREY + (stilts ? 0.2 : 0.4);
      if (detail === 1) {
        // From a distance, a shadowed strip per floor reads as windows and balconies
        for (let i = 0; i < bays; i++)
          if ((i + f * 3 + b.seed) % 5 !== 0)
            (one(i, f, b.seed, 6) ? lights! : glass!).push(pane(on, (i + 0.2) / bays, (i + 0.8) / bays, z + 0.9, z + 2.4));
        continue;
      }
      for (let i = 0; i < bays; i++) {
        const [k0, k1] = [i / bays, (i + 1) / bays];
        const w = k1 - k0;
        const on1 = one(i, f, b.seed, 5);
        if ((i + b.seed) % 3 === 0 && n > 7) {
          // Balcony: a deep opening, a door, a slab and a railing standing out from the wall
          recess!.push(pane(on, k0 + w * 0.06, k1 - w * 0.06, z + 0.1, z + 2.7));
          (on1 ? lights! : glass!).push(pane(on, k0 + w * 0.3, k1 - w * 0.3, z + 0.1, z + 2.3));
          slabs!.push([on(k0, z + 0.1), on(k1, z + 0.1), on(k1, z + 0.1, 1.1), on(k0, z + 0.1, 1.1)]);
          rails!.push(pane(on, k0, k1, z - 0.15, z + 1, 1.1));
        } else {
          (on1 ? lights! : glass!).push(pane(on, k0 + w * 0.22, k1 - w * 0.22, z + 0.9, z + 2.35));
          shades!.push([on(k0 + w * 0.14, z + 2.55), on(k1 - w * 0.14, z + 2.55), on(k1 - w * 0.14, z + 2.4, 0.6), on(k0 + w * 0.14, z + 2.4, 0.6)]);
        }
      }
    }
    p.quads(recess!, mix(color, '#20242e', 0.45));
    p.quads(glass!, dark);
    p.quads(lights!, lit);
    p.quads(shades!, trim[0]);
    p.quads(slabs!, trim[0]);
    p.quads(rails!, right ? trim[2] : trim[1]);
    if (stilts) {
      // Parking at ground level, between columns
      const gaps: Quads = [];
      for (let i = 0; i < bays; i++) gaps.push(pane(on, (i + 0.12) / bays, (i + 0.88) / bays, 0, 2.7));
      p.quads(gaps, mix(color, '#141b22', 0.6));
    }
    p.poly(pane(on, 0, 1, b.h - 0.9, b.h), right ? trim[2] : trim[1]);
  });
  parapet(p, b, mix(body[0], '#7d8a86', 0.35));
  if (!detail) return;
  const [x0, y0, x1, y1] = b.box;
  const wide = x1 - x0 > 9 && y1 - y0 > 9;
  if (wide) stairRoom(p, b.x - 1.5, b.y - 1.5, b.h, body);
  if (detail > 1 && wide) {
    tank(p, b.x + 2.6, b.y - 1.4, b.h);
    tank(p, b.x + 2.6, b.y + 1.4, b.h);
    if (b.seed % 4 === 0 && x1 - x0 > 16) solar(p, b.x - 8, b.y + 1.5, b.h, 2);
  }
}

function house(p: Painter, b: Building, tone: Tone, lit: string, detail: number) {
  const body = tone(HOUSES[b.seed % HOUSES.length]!);
  const trim = tone('#fff7e8');
  const pitched = b.outline.length === 4 && b.seed % 3 === 0;
  const h = pitched ? b.h - 0.8 : b.h;
  let first = true;
  p.prism(b.outline, 0, h, body, b.hidden, (a, e, color) => {
    const { on, n } = wallOf(a, e);
    if (!detail || n < 3) return;
    const bays = Math.max(1, Math.round(n / 4));
    const [glass, lights, shades]: Quads[] = [[], [], []];
    for (let f = 0; f < b.storeys; f++)
      for (let i = 0; i < bays; i++) {
        const z = f * STOREY + 0.4;
        const [k0, k1] = [(i + 0.26) / bays, (i + 0.74) / bays];
        if (f === 0 && i === 0 && first) {
          p.poly(pane(on, k0, k0 + 1.2 / n, 0, 2.3), '#7a4a30');
          continue;
        }
        (one(i, f, b.seed, 3) ? lights! : glass!).push(pane(on, k0, k1, z + 0.8, z + 2.1));
        if (detail > 1) shades!.push([on(k0 - 0.02, z + 2.35), on(k1 + 0.02, z + 2.35), on(k1 + 0.02, z + 2.15, 0.7), on(k0 - 0.02, z + 2.15, 0.7)]);
      }
    first = false;
    p.quads(glass!, mix(color, '#1d3040', 0.6));
    p.quads(lights!, lit);
    p.quads(shades!, trim[0]);
    if (b.storeys > 1) p.poly(pane(on, 0, 1, STOREY + 0.1, STOREY + 0.45), trim[1]);
  });
  if (pitched) {
    // Clay-tiled roof with the ridge along the longer side
    const o = b.outline;
    const long = Math.hypot(o[1]![0] - o[0]![0], o[1]![1] - o[0]![1]) >= Math.hypot(o[2]![0] - o[1]![0], o[2]![1] - o[1]![1]);
    const q = long ? o : [o[1]!, o[2]!, o[3]!, o[0]!];
    const half = (m: Point, w: Point): Point3 => [(m[0] + w[0]) / 2, (m[1] + w[1]) / 2, h + 2.4];
    const [r0, r1] = [half(q[0]!, q[3]!), half(q[1]!, q[2]!)];
    const tiles = tone('#c4603c');
    const slope = (m: Point, w: Point, u: Point3, v: Point3) => {
      const facing = w[1] - m[1] - (w[0] - m[0]);
      return { points: [[...m, h] as Point3, [...w, h] as Point3, v, u], facing };
    };
    const gable = (m: Point, w: Point, top: Point3) => p.poly([[...m, h], [...w, h], top], body[2]);
    gable(q[1]!, q[2]!, r1);
    gable(q[3]!, q[0]!, r0);
    [slope(q[0]!, q[1]!, r0, r1), slope(q[2]!, q[3]!, r1, r0)]
      .sort((m, w) => m.facing - w.facing)
      .forEach((m, i) => p.poly(m.points, i ? tiles[0] : tiles[2]));
    return;
  }
  parapet(p, b, mix(body[0], '#8a8f86', 0.35));
  if (detail > 1 && b.box[2] - b.box[0] > 7) {
    p.box(b.x - 2, b.y - 2, 2.8, 2.6, b.h, 2.2, body);
    tank(p, b.x + 1.8, b.y - 0.6, b.h);
  }
}

function school(p: Painter, b: Building, tone: Tone, lit: string, detail: number) {
  const [body, trim] = [tone('#e8c98f'), tone('#fff7e3')];
  p.prism(b.outline, 0, b.h, body, b.hidden, (a, e, color) => {
    const { on, n } = wallOf(a, e);
    if (!detail || n < 4) return;
    const bays = Math.max(1, Math.round(n / 5));
    const [dark, columns, slabs]: Quads[] = [[], [], []];
    for (let f = 0; f < b.storeys; f++) {
      const z = f * STOREY + 0.4;
      dark!.push(pane(on, 0.01, 0.99, z + 0.9, z + 2.8));
      slabs!.push(pane(on, 0, 1, z - 0.2, z + 0.9));
    }
    for (let i = 0; i <= bays; i++) columns!.push(pane(on, Math.max(0, i / bays - 0.4 / n), Math.min(1, i / bays + 0.4 / n), 0, b.h));
    p.quads(dark!, mix(mix(color, '#1d3040', 0.5), lit, 0.18));
    p.quads(slabs!, mix(color, trim[1], 0.45));
    p.quads(columns!, trim[1]);
  });
  parapet(p, b, mix(body[0], '#7d8a86', 0.3));
}

/** The low shopping buildings: big panes of glass under a deep flat roof edge. */
function shops(p: Painter, b: Building, tone: Tone, lit: string, detail: number) {
  const [body, trim] = [tone('#d8c6a8'), tone('#4b4f52')];
  p.prism(b.outline, 0, b.h, body, b.hidden, (a, e, color) => {
    const { on, n } = wallOf(a, e);
    if (!detail || n < 5) return;
    const bays = Math.max(1, Math.round(n / 5.5));
    const [upper, lower]: Quads[] = [[], []];
    for (let i = 0; i < bays; i++) {
      upper!.push(pane(on, (i + 0.08) / bays, (i + 0.92) / bays, 4.9, 7.6));
      lower!.push(pane(on, (i + 0.06) / bays, (i + 0.94) / bays, 0.3, 4));
    }
    p.quads(upper!, mix(mix(color, '#1d3040', 0.5), lit, 0.35));
    p.quads(lower!, mix(lit, color, 0.15));
    p.poly(pane(on, 0, 1, b.h - 1, b.h), color === body[2] ? trim[2] : trim[1]);
  });
  if (!detail) return;
  const [x0, y0, x1, y1] = b.box;
  if (x1 - x0 < 18 || y1 - y0 < 18) return;
  // Roof garden, skylight and cooling plant
  const at = (k: number, m: number) => [lerp(x0, x1, k), lerp(y0, y1, m)] as const;
  if (b.part % 3 === 1) {
    const [x, y] = at(0.2, 0.22);
    return solar(p, x, y, b.h, 5);
  }
  if (b.part % 3 === 2) {
    const [x, y] = at(0.2, 0.25);
    return p.box(x, y, (x1 - x0) * 0.55, (y1 - y0) * 0.4, b.h, 1.6, [mix(lit, body[0], 0.45), body[1], body[2]]);
  }
  const [gx, gy] = at(0.16, 0.18);
  p.box(gx, gy, (x1 - x0) * 0.3, (y1 - y0) * 0.55, b.h, 0.5, tone('#7fb08a'));
  const [sx, sy] = at(0.56, 0.2);
  p.box(sx, sy, (x1 - x0) * 0.24, (y1 - y0) * 0.26, b.h, 1.3, [mix(lit, body[0], 0.35), body[1], body[2]]);
  const [ax, ay] = at(0.58, 0.62);
  for (const k of [0, 1, 2]) p.box(ax + k * 3.4, ay, 2.4, 2.4, b.h, 1.7, tone('#ccd2d2'));
}
