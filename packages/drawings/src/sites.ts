import { clamp, type Painter, type Point3, type Shades } from './iso';

export type SiteKind = 'tower' | 'pour' | 'scaffold' | 'dig' | 'houses';

/** add() queues something to draw; things further from the viewer are drawn first. */
export type Add = (x: number, y: number, draw: () => void, bump?: number) => void;
type DrawSite = (p: Painter, add: Add, t: number) => void;

const SLAB: Shades = ['#d9a26a', '#b86a3a', '#8d4a35'];
const TOP: Shades = ['#ffe1ae', '#b86a3a', '#8d4a35'];
const COLUMN: Shades = ['#c98a55', '#c57f49', '#96523a'];
const BRICK: Shades = ['#e0693c', '#c14f27', '#9c3b1b'];
const STEEL = '#ffb03b';
const YELLOW: Shades = ['#ffd21f', '#e0a800', '#b98900'];
const GREY: Shades = ['#c9cdd0', '#9ba2a7', '#7d858b'];
const CREAM: Shades = ['#fff1d8', '#efd3a4', '#cfa877'];
const TIMBER = '#c99a5b';
const DARK: Shades = ['#4a4f55', '#33383d', '#24282c'];

const FLOOR = 8;

function frame(p: Painter, x: number, y: number, w: number, d: number, floors: number) {
  for (let i = 0; i <= floors; i++) {
    const z = i * FLOOR;
    p.box(x, y, w, d, z, 1.4, i === floors ? TOP : SLAB);
    if (i === floors) break;
    for (const v of [0.02, 0.48, 0.93])
      for (const u of [0.02, 0.48, 0.93])
        if (u !== 0.48 || v !== 0.48)
          p.box(x + w * u, y + d * v, 1.6, 1.6, z + 1.4, FLOOR - 1.4, COLUMN);
  }
}

function crane(p: Painter, x: number, y: number, h: number, angle: number, hook: number, reach: number) {
  for (let z = 0; z < h; z += 4) {
    p.line([[x - 1.5, y, z], [x + 1.5, y, z + 4]], STEEL, 0.24);
    p.line([[x + 1.5, y, z], [x - 1.5, y, z + 4]], STEEL, 0.24);
  }
  p.line([[x - 1.5, y, 0], [x - 1.5, y, h]], STEEL, 0.42);
  p.line([[x + 1.5, y, 0], [x + 1.5, y, h]], STEEL, 0.42);
  const u = Math.cos(angle);
  const v = Math.sin(angle);
  const tip: Point3 = [x + u * reach, y + v * reach, h];
  const tail: Point3 = [x - u * 15, y - v * 15, h];
  const peak: Point3 = [x, y, h + 9];
  p.line([tail, tip], STEEL, 0.65);
  p.line([tip, peak, tail], STEEL, 0.2);
  p.line([[x, y, h], peak], STEEL, 0.5);
  p.box(tail[0] - 2, tail[1] - 2, 4, 4, h - 5, 5, TOP);
  const cx = x + u * reach * 0.68;
  const cy = y + v * reach * 0.68;
  p.line([[cx, cy, h], [cx, cy, hook]], '#ffe1ae', 0.2);
  p.box(cx - 4, cy - 1, 8, 2, hook - 2, 2, TOP);
}

const bricks = (p: Painter, x: number, y: number) => {
  for (let i = 0; i < 3; i++) p.box(x + i * 0.8, y, 9 - i * 1.6, 5, i * 1.8, 1.7, BRICK);
};

function brickWall(p: Painter, x: number, y: number, length: number, rows: number) {
  p.box(x, y, length, 1.6, 0, rows * 1.1, BRICK);
  if (p.v.s < 5) return;
  for (let r = 1; r < rows; r++)
    p.line([[x, y + 1.6, r * 1.1], [x + length, y + 1.6, r * 1.1]], '#e9a583', 0.1);
  for (let r = 0; r < rows; r++)
    for (let c = 1 + (r % 2) * 1.2; c < length; c += 2.4)
      p.line([[x + c, y + 1.6, r * 1.1], [x + c, y + 1.6, (r + 1) * 1.1]], '#e9a583', 0.1);
}

const cementBags = (p: Painter, x: number, y: number) => {
  for (const [i, j, k] of [[0, 0, 0], [3.4, 0, 0], [0, 2.4, 0], [3.4, 2.4, 0], [1.6, 1.2, 1]] as const)
    p.box(x + i, y + j, 3.1, 2.1, k * 1.3, 1.3, ['#e6e0d2', '#c3bba8', '#a59c88']);
};

const tower: DrawSite = (p, add, t) => {
  add(0, 0, () => frame(p, -15, -14, 30, 28, 3));
  add(0, 0, () => {
    // Steel bars waiting for the next floor
    for (const x of [-14, -7, 0, 7, 13])
      for (const y of [-13, 13]) p.line([[x, y, 25], [x, y, 29]], '#a8522a', 0.25);
  }, 0.1);
  add(30, -24, () => crane(p, 30, -24, 56, 2.55 + Math.sin(t / 6.5) * 0.4, 44 + Math.sin(t / 4) * 4, 45));
  add(-4, 24, () => brickWall(p, -13, 23.4, 16, 4));
  add(27, 20, () => bricks(p, 23, 19));
  add(31, 20, () => p.pile(31.5, 21, 4.6, 4, '#f3d08c', '#cf9f58'));
  add(-32, 2, () => cementBags(p, -36, 0));
};

const pour: DrawSite = (p, add, t) => {
  const z = 1.6;
  add(-10, -10, () => {
    p.box(-24, -18, 44, 34, 0, z, ['#b9a68a', TIMBER, '#9c713d']);
    // The wet half creeps forward, then starts again
    const wet = -2 + ((t * 0.25) % 12);
    p.poly([[-23, wet, z], [-23, 15, z], [19, 15, z], [19, wet + 3, z], [4, wet - 2, z]], '#8f989d');
    p.poly([[-23, wet + 5, z], [-23, 15, z], [19, 15, z], [19, wet + 8, z]], '#a3abaf');
    p.clip([[-23, -17, z], [19, -17, z], [19, wet + 3, z], [4, wet - 2, z], [-23, wet, z]], () => {
      for (let x = -22; x < 20; x += 3) p.line([[x, -17, z], [x, 15, z]], '#9c4a26', 0.22);
      for (let y = -16; y < 15; y += 3) p.line([[-23, y, z], [19, y, z]], '#9c4a26', 0.22);
    });
  });
  for (const x of [-22, -8, 6, 18])
    add(x, -16, () => {
      for (const d of [0, 1, 2]) p.line([[x + d * 0.6, -16, z], [x + d * 0.6, -16, 9]], '#9c4a26', 0.25);
    });
  // Mixer truck with a turning drum
  add(-14, 25, () => {
    p.box(-25, 21.5, 20, 6, 1.2, 1.6, DARK);
    p.box(-9.5, 21.5, 5.5, 6, 2.4, 6, YELLOW);
    p.poly([[-4, 22.5, 5], [-4, 26.5, 5], [-4, 26.5, 7.6], [-4, 22.5, 7.6]], '#cfe6ee');
    p.line([[-20, 24.5, 6.8], [-14, 24.5, 7.4]], '#e9ecee', 7);
    p.g.save();
    p.g.setLineDash([p.v.s * 1.6, p.v.s * 2.2]);
    p.g.lineDashOffset = -t * p.v.s * 4;
    p.line([[-23, 24.5, 6.5], [-11, 24.5, 7.7]], '#ff7a1a', 5.4);
    p.g.restore();
    for (const x of [-22, -18, -7]) {
      p.g.fillStyle = '#17171a';
      const [cx, cy] = p.p(x, 27.6, 1.6);
      p.g.beginPath();
      p.g.ellipse(cx, cy, 1.35 * p.v.s, 1.6 * p.v.s, 0, 0, Math.PI * 2);
      p.g.fill();
    }
  });
  // Pump arm reaching over the slab
  add(-6, 14, () => {
    const sway = Math.sin(t / 3) * 3;
    const end: Point3 = [2 + sway, 0, 20];
    p.line([[-20, 24.5, 9], [-22, 18, 27], [-8, 8, 33], end], '#e94f37', 1.1);
    p.line([end, [2 + sway, 0, 4]], '#5a6066', 1);
    p.g.setLineDash([p.v.s * 0.9, p.v.s * 0.7]);
    p.g.lineDashOffset = -t * p.v.s * 9;
    p.line([[2 + sway, 0, 5], [2 + sway, 0, z]], '#a3abaf', 1.2);
    p.g.setLineDash([]);
    p.g.lineDashOffset = 0;
  }, 6);
  add(30, -14, () => cementBags(p, 28, -20));
};

const scaffold: DrawSite = (p, add, t) => {
  const floors = 6;
  const h = floors * FLOOR;
  add(0, -3, () => {
    p.box(-12, -14, 24, 22, 0, h, CREAM);
    // Window openings
    for (let f = 0; f < floors; f++)
      for (const k of [0.12, 0.42, 0.72]) {
        const z = f * FLOOR + 2;
        const x = -12 + 24 * k;
        const y = -14 + 22 * k;
        p.poly([[x, 8, z], [x + 3.6, 8, z], [x + 3.6, 8, z + 4], [x, 8, z + 4]], '#6f7f86');
        p.poly([[12, y, z], [12, y + 3.4, z], [12, y + 3.4, z + 4], [12, y, z + 4]], '#55656d');
      }
    p.box(-6, -9, 8, 8, h, 5, CREAM);
  });
  add(0, -3, () => {
    // Scaffolding on both faces, with green safety net on one
    for (let x = -13; x <= 13; x += 6.5) p.line([[x, 12.5, 0], [x, 12.5, h + 4]], '#7d868c', 0.28);
    for (let y = -14; y <= 12; y += 6.5) p.line([[15, y, 0], [15, y, h + 4]], '#7d868c', 0.28);
    for (let z = FLOOR; z <= h; z += FLOOR) {
      p.poly([[-13, 9, z], [13, 9, z], [13, 12.5, z], [-13, 12.5, z]], TIMBER);
      p.line([[-13, 12.5, z + 3.4], [13, 12.5, z + 3.4]], '#7d868c', 0.2);
      p.line([[15, -14, z], [15, 12.5, z]], '#7d868c', 0.28);
    }
    p.poly([[15, -14, 0], [15, 12.5, 0], [15, 12.5, h - 10], [15, -14, h - 10]], 'rgba(64,160,96,.72)');
    for (let y = -14; y < 12; y += 2.6)
      p.line([[15, y, 0], [15, y, h - 10]], 'rgba(255,255,255,.16)', 0.14);
    // Goods lift
    const lift = (0.5 - Math.cos(t / 3) / 2) * (h - 8);
    p.line([[-15, 10, 0], [-15, 10, h + 3]], '#59636c', 0.9);
    p.box(-19, 8, 3.6, 4, lift, 5, YELLOW);
  }, 0.1);
  add(18, 26, () => p.pile(22, 26.5, 5, 4.4, '#f3d08c', '#cf9f58'));
  add(-32, 0, () => bricks(p, -35, -4));
};

const PIT = { x0: -22, x1: 8, y0: -18, y1: 10, z: -7 };

const dig: DrawSite = (p, add, t) => {
  const { x0, x1, y0, y1, z } = PIT;
  add(-60, -60, () => {
    const rim: Point3[] = [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
    p.clip(rim, () => {
      p.poly([[x0, y0, z], [x1, y0, z], [x1, y1 + 20, z], [x0, y1 + 20, z]], '#8a5432');
      p.poly([[x0, y0, z], [x1 + 20, y0, z], [x1 + 20, y0, 0], [x0, y0, 0]], '#a5673d');
      p.poly([[x0, y0, z], [x0, y1 + 20, z], [x0, y1 + 20, 0], [x0, y0, 0]], '#744326');
      p.poly([[x1 - 8, y0, z], [x1, y0, 0], [x1, y0 + 9, 0], [x1 - 8, y0 + 9, z]], '#b97a4a');
      for (const [x, y] of [[-18, -14], [-10, -14], [-18, -5]] as const)
        p.box(x, y, 3.4, 3.4, z, 2, GREY);
    });
    p.line([...rim, rim[0]!], '#e0a66c', 0.5);
  });
  // Excavator, reaching into the pit and swinging back
  const cycle = Math.sin(t / 1.6);
  add(18, -6, () => {
    for (const y of [-10.5, -4]) p.box(12, y, 13, 2.8, 0, 2.6, DARK);
    p.box(13, -9.5, 11, 7.5, 2.8, 4.4, YELLOW);
    p.box(14, -5.5, 5, 3.8, 7.2, 4.6, ['#ffd21f', '#cfe6ee', '#9fc3d0']);
    const elbow: Point3 = [6 - cycle, -7, 18 + cycle * 1.6];
    const wrist: Point3 = [-2 - cycle * 2.5, -7, 5 - cycle * 5];
    p.line([[14, -7, 6], elbow], '#e0a800', 1.9);
    p.line([elbow, wrist], '#ffd21f', 1.5);
    p.box(wrist[0] - 1.8, wrist[1] - 1.8, 3.8, 3.6, wrist[2] - 3, 3, DARK);
  }, 4);
  add(-14, 27, () => p.pile(-15, 24, 7, 7, '#b97a4a', '#8a5432'));
  add(-4, 25, () => p.pile(-5, 22, 5, 4.6, '#b97a4a', '#8a5432'));
  // Tipper truck
  add(28, 13, () => {
    p.box(24, 6, 6, 18, 1.2, 1.4, DARK);
    p.box(24, 18.6, 6, 5.4, 2.6, 5.4, ['#f2efe6', '#d2cfc4', '#b1aea3']);
    p.poly([[24.6, 24, 5], [29.4, 24, 5], [29.4, 24, 7.4], [24.6, 24, 7.4]], '#55656d');
    p.box(23.6, 5.6, 6.8, 12.2, 2.6, 4.2, ['#8a5432', '#e8574a', '#bb3b32']);
  });
};

type Stage = 'done' | 'rafters' | 'walls';

function house(p: Painter, x: number, y: number, stage: Stage, roof: Shades) {
  const w = 18;
  const d = 13;
  const h = stage === 'walls' ? 4.4 : 9;
  const X = x + w;
  const Y = y + d;
  const ym = y + d / 2;
  if (stage === 'walls') {
    p.poly([[x, y, 0.2], [X, y, 0.2], [X, Y, 0.2], [x, Y, 0.2]], '#b9a68a');
    p.box(x, y, w, 1.4, 0, h, BRICK);
    p.box(x, y, 1.4, d, 0, h, BRICK);
    p.box(X - 1.4, y, 1.4, d, 0, h - 1.5, BRICK);
    p.box(x, Y - 1.4, w * 0.4, 1.4, 0, h - 1, BRICK);
    p.box(x + w * 0.65, Y - 1.4, w * 0.35, 1.4, 0, h - 2.2, BRICK);
    return;
  }
  p.box(x, y, w, d, 0, h, stage === 'done' ? CREAM : BRICK);
  p.poly([[x + 3, Y, 0], [x + 6, Y, 0], [x + 6, Y, 5.6], [x + 3, Y, 5.6]], '#7a4a30');
  p.poly([[x + 10, Y, 3], [x + 14.5, Y, 3], [x + 14.5, Y, 6.4], [x + 10, Y, 6.4]], '#6f7f86');
  p.poly([[X, ym - 2.2, 3], [X, ym + 2.2, 3], [X, ym + 2.2, 6.4], [X, ym - 2.2, 6.4]], '#55656d');
  const r = h + 6;
  if (stage === 'done') {
    p.poly([[x - 1, y - 1, h], [X + 1, y - 1, h], [X + 1, ym, r], [x - 1, ym, r]], roof[2]);
    p.poly([[X, y, h], [X, Y, h], [X, ym, r]], CREAM[2]);
    p.poly([[x - 1, Y + 1, h - 0.6], [X + 1, Y + 1, h - 0.6], [X + 1, ym, r], [x - 1, ym, r]], roof[0]);
    for (let k = 0.2; k < 1; k += 0.2)
      p.line([[x - 1, Y + 1 + (ym - Y - 1) * k, h + (r - h) * k], [X + 1, Y + 1 + (ym - Y - 1) * k, h + (r - h) * k]], roof[1], 0.2);
  } else {
    for (let k = 0; k <= w; k += 3) p.line([[x + k, y, h], [x + k, ym, r], [x + k, Y, h]], TIMBER, 0.6);
    p.line([[x, ym, r], [X, ym, r]], TIMBER, 0.7);
  }
}

const houses: DrawSite = (p, add) => {
  const red: Shades = ['#d9583a', '#b8432a', '#a23b25'];
  const blue: Shades = ['#4f7fa8', '#3c678c', '#345a7b'];
  add(-24, -14, () => house(p, -33, -21, 'done', red));
  add(3, -24, () => house(p, -6, -32, 'done', blue));
  add(8, -10, () => house(p, 2, -10, 'rafters', red), -4);
  add(-18, 9, () => house(p, -25, 4, 'walls', red));
  add(29, -9, () => cementBags(p, 27, -12));
  add(34, 8, () => p.pile(33.5, 9, 4.4, 3.8, '#f3d08c', '#cf9f58'));
  add(24, 22, () => bricks(p, 21, 18));
  add(4, 11, () => brickWall(p, -2, 9.6, 12, 3));
};

const DRAW: Record<SiteKind, DrawSite> = { tower, pour, scaffold, dig, houses };

export function drawSiteGround(p: Painter, r: number, dusk: number) {
  p.glow(r * 1.5, '#ff9a4d', 0.85 + dusk * 0.1);
  p.disk(0, 0, r);
  p.g.fillStyle = 'rgba(214,146,84,.62)';
  p.g.fill();
}

/** The dashed line round a site, slowly turning. */
export function drawSiteRing(p: Painter, r: number, t: number) {
  p.disk(0, 0, r);
  p.g.setLineDash([14, 9]);
  p.g.lineDashOffset = -t * 16;
  p.g.strokeStyle = '#fff';
  p.g.lineWidth = clamp(p.v.s * 0.8, 1.6, 3.5);
  p.g.stroke();
  p.g.setLineDash([]);
  p.g.lineDashOffset = 0;
}

export const drawSite = (kind: SiteKind, p: Painter, add: Add, t: number) => DRAW[kind](p, add, t);
