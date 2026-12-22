import { Painter, random, type Shades } from './iso';
import { SITES } from './people';

export const BLOCK = 34;
export const CITY = 25;
const LANE = BLOCK / 2;

interface Block {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  park: boolean;
  tank: boolean;
  windows: { right: boolean; u: number; z: number }[];
  trees: [number, number, number][];
}

export interface Palette {
  ground: string;
  road: string;
  roof: string;
  left: string;
  right: string;
  park: string;
}

const ENTRANCE = { x: SITES[0]!.x + 68, y: SITES[0]!.y + 42 };

const inSite = (x: number, y: number, margin: number) =>
  SITES.some((s) => Math.hypot(x - s.x, y - s.y) < s.r + margin);

function buildCity(): Block[] {
  const rnd = random(11);
  const blocks: Block[] = [];
  for (let i = -CITY; i <= CITY; i++)
    for (let j = -CITY; j <= CITY; j++) {
      const x = i * BLOCK;
      const y = j * BLOCK;
      if (inSite(x, y, 15)) continue;
      const w = 18 + rnd() * 7;
      const d = 18 + rnd() * 7;
      const h = 4 + rnd() ** 2 * 24;
      // Keep the ground open where Ramesh walks in, so nothing hides him
      const open = Math.hypot(x - ENTRANCE.x, y - ENTRANCE.y) < 40;
      const park = rnd() < 0.13 || open;
      blocks.push({
        x,
        y,
        w,
        d,
        h,
        park,
        tank: rnd() < 0.35,
        windows: Array.from({ length: Math.min(7, Math.floor(h / 2.6)) }, () => ({
          right: rnd() > 0.5,
          u: 0.1 + rnd() * 0.68,
          z: 2 + rnd() * Math.max(0, h - 5),
        })),
        trees: Array.from({ length: open ? 0 : 5 }, (): [number, number, number] => [
          (rnd() - 0.5) * 18,
          (rnd() - 0.5) * 18,
          3 + rnd() * 1.8,
        ]),
      });
    }
  return blocks;
}

export const BLOCKS = buildCity();

const CAR_COLORS: Shades[] = [
  ['#f2efe6', '#c9c8c0', '#a9aaa5'],
  ['#ffb03b', '#d98a1c', '#b56f12'],
  ['#e8574a', '#bb3b32', '#962c26'],
  ['#6fb7d6', '#4a8dab', '#376f89'],
];

const carRandom = random(29);
export const CARS = Array.from({ length: 70 }, (_, i) => ({
  lane: Math.floor(carRandom() * (CITY * 2)) - CITY,
  alongX: i % 2 === 0,
  way: carRandom() > 0.5 ? 1 : -1,
  start: carRandom(),
  speed: 7 + carRandom() * 8,
  color: CAR_COLORS[i % CAR_COLORS.length]!,
}));

export function carAt(car: (typeof CARS)[number], t: number) {
  const length = CITY * 2 * BLOCK;
  const run = (((car.start * length + car.way * car.speed * t) % length) + length) % length;
  const along = run - length / 2;
  const across = car.lane * BLOCK + LANE + car.way * (car.alongX ? 1.4 : -1.4);
  const [x, y] = car.alongX ? [along, across] : [across, along];
  return { x, y, hidden: inSite(x, y, 1) };
}

export function drawCar(p: Painter, car: (typeof CARS)[number]) {
  const [w, d] = car.alongX ? [5, 2.3] : [2.3, 5];
  p.box(-w / 2, -d / 2, w, d, 0.3, 1.3, car.color);
  p.box(-w / 4, -d / 4 - 0.4, w / 2, d / 2 + 0.8, 1.6, 1.1, ['#dfeaf0', '#2d3b45', '#22303a']);
}

export function drawRoads(p: Painter, color: string, flat = 0) {
  const L = CITY * BLOCK + LANE;
  p.at(0, 0);
  p.g.globalAlpha = 0.6 + flat * 0.4;
  for (let i = -CITY; i <= CITY + 1; i++) {
    const k = i * BLOCK - LANE;
    p.line([[k, -L, 0], [k, L, 0]], color, 5.4);
    p.line([[-L, k, 0], [L, k, 0]], color, 5.4);
  }
  p.g.globalAlpha = 1;
}

export function drawTree(p: Painter, x: number, y: number, r: number, dark: string, light: string) {
  const { g } = p;
  p.line([[x, y, 0], [x, y, r * 1.6]], '#5a4335', 0.8);
  const [px, py] = p.p(x, y, r * 1.9);
  const R = r * p.v.s;
  g.fillStyle = dark;
  g.beginPath();
  g.arc(px, py, R, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = light;
  g.beginPath();
  g.arc(px - R * 0.25, py - R * 0.3, R * 0.62, 0, Math.PI * 2);
  g.fill();
}

/** flat = 1 draws the block as a plain shape on a paper map. */
export function drawBlock(p: Painter, b: Block, c: Palette, light: string, flat = 0) {
  const x = -b.w / 2;
  const y = -b.d / 2;
  if (b.park) {
    p.poly([[-12, -12, 0], [12, -12, 0], [12, 12, 0], [-12, 12, 0]], c.park);
    if (flat > 0.5) return;
    for (const [tx, ty, r] of b.trees) drawTree(p, tx, ty, r, c.right, c.roof);
    return;
  }
  if (flat >= 1) return p.poly([[x, y, 0], [-x, y, 0], [-x, -y, 0], [x, -y, 0]], c.roof);
  p.box(x, y, b.w, b.d, 0, b.h * (1 - flat), [c.roof, c.left, c.right]);
  if (flat > 0) return;
  for (const { right, u, z } of b.windows) {
    if (right) {
      const a = y + b.d * u;
      p.poly([[-x, a, z], [-x, a + 2.6, z], [-x, a + 2.6, z + 2.2], [-x, a, z + 2.2]], light);
    } else {
      const a = x + b.w * u;
      p.poly([[a, -y, z], [a + 2.6, -y, z], [a + 2.6, -y, z + 2.2], [a, -y, z + 2.2]], light);
    }
  }
  if (b.tank && p.v.s > 1.6) p.box(x + 3, y + 3, 4, 4, b.h, 3.4, [c.left, c.right, c.ground]);
}
