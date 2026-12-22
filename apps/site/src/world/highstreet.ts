import type { Add, Palette } from './city';
import { drawTree } from './city';
import { drawFigure } from '@onplot/drawings';
import { clamp, mix, random, type Painter, type Point3, type Shades } from '@onplot/drawings';
import type { Solid, Sprites } from './sprites';

/** The café terrace on Balewadi High Street, along the front of the shopping building. */
const Y0 = -33;
const Y1 = 82;
/** The building's wall leans very slightly. */
const wall = (y: number) => 56.4 + (y - Y0) * 0.022;
const EDGE = 73;

const TABLES = Array.from({ length: 12 }, (_, i) => ({ x: wall(0) + 6.2 + (i % 2) * 3.4, y: Y0 + 6 + i * 9.4 }));
const PLANTERS = Array.from({ length: 8 }, (_, i) => Y0 + 8 + i * 14.6);
const LAMPS = Array.from({ length: 5 }, (_, i) => Y0 + 15 + i * 21.5);

const rnd = random(77);
const SHIRTS = ['#e8574a', '#d9a441', '#5b9bd5', '#8f6fc4', '#f2efe6', '#3fa37c'];
const SKIN = ['#a9673f', '#8d5432', '#c08457', '#74452b'];
const strollers = Array.from({ length: 22 }, (_, i) => ({
  x: EDGE - 5.2 + rnd() * 2.6,
  y: Y0 + rnd() * 90,
  reach: 16 + rnd() * 40,
  speed: 2.2 + rnd() * 1.4,
  phase: rnd() * 90,
  shirt: SHIRTS[i % SHIRTS.length]!,
  skin: SKIN[i % SKIN.length]!,
}));

export function drawHighStreetGround(p: Painter, c: Palette) {
  p.poly([[wall(Y0) - 1, Y0 - 2, 0], [EDGE, Y0 - 2, 0], [EDGE + 2, Y1 + 1, 0], [wall(Y1) - 1, Y1 + 1, 0]], mix('#c9a988', c.road, 0.3));
  if (p.v.s < 2.2) return;
  const seams: Point3[][] = [];
  for (let y = Y0; y < Y1; y += 5) seams.push([[wall(y), y, 0], [EDGE, y, 0], [EDGE, y + 0.16, 0], [wall(y), y + 0.16, 0]]);
  p.quads(seams, mix('#a78a6c', c.road, 0.35));
}

const block = (x0: number, y0: number, x1: number, y1: number, h: number, pad: number): Solid => ({ outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h, pad });
const FRONTS = Array.from({ length: 10 }, (_, i) => Y0 + i * 11.5)
  .filter((y) => y < Y1 - 6)
  .map((y) => ({ y, solid: block(wall(y + 5), y, wall(y + 5) + 4, y + 11.5, 5, 0.6) }));
const TABLE_SOLIDS = TABLES.map((q) => block(q.x - 2, q.y - 2, q.x + 2, q.y + 2.5, 9, 1.5));
const PLANTER_SOLIDS = PLANTERS.map((y) => block(EDGE - 2.6, y - 3, EDGE + 1, y + 3, 8, 1));

export function drawHighStreet(p: Painter, sprites: Sprites, add: Add, t: number, c: Palette) {
  const s = p.v.s;
  if (s < 0.9) return;
  const metal: Shades = [mix('#4b5054', c.roof, 0.15), mix('#3a3f43', c.left, 0.15), mix('#2c3034', c.right, 0.15)];
  const wood: Shades = ['#b98a5e', '#97693f', '#7c5433'];

  // Shop fronts, in short lengths so people pass correctly in front
  for (const { y, solid } of FRONTS) {
    const x = wall(y + 5);
    add(x + 2, y + 5.7, () => sprites.draw(p, solid, () => {
      p.poly([[x, y, 0.2], [x, y + 11.5, 0.2], [x, y + 11.5, 4.1], [x, y, 4.1]], '#ffe2a6');
      // People and shelves inside, as soft shapes behind the glass
      const inside: Point3[][] = [];
      for (const k of [1.2, 4.1, 8.2]) inside.push([[x, y + k, 0.3], [x, y + k + 1.4, 0.3], [x, y + k + 1.4, 2.4], [x, y + k, 2.4]]);
      p.quads(inside, '#dba766');
      const frames: Point3[][] = [];
      for (let k = 0; k <= 11.5; k += 2.3) frames.push([[x, y + k - 0.1, 0.2], [x, y + k + 0.1, 0.2], [x, y + k + 0.1, 4.1], [x, y + k - 0.1, 4.1]]);
      frames.push([[x, y, 3], [x, y + 11.5, 3], [x, y + 11.5, 3.16], [x, y, 3.16]]);
      p.quads(frames, '#3a3f43');
      // One long flat canopy, with timber underneath and a line of light along its edge
      p.box(x, y, 4, 11.5, 4.3, 0.4, metal);
      p.poly([[x + 4, y, 4.3], [x + 4, y + 11.5, 4.3], [x + 4, y + 11.5, 4.42], [x + 4, y, 4.42]], '#ffe2a6');
      p.box(x + 3.4, y + 0.2, 0.25, 0.25, 0, 4.3, metal);
    }), 16);
  }

  for (const [i, q] of TABLES.entries())
    add(q.x, q.y, () => sprites.draw(p, TABLE_SOLIDS[i]!, () => {
      const chair = (dx: number, dy: number) => {
        p.box(q.x + dx - 0.35, q.y + dy - 0.35, 0.7, 0.7, 0.45, 0.14, wood);
        p.box(q.x + dx - 0.35, q.y + dy - 0.35, dx < 0 ? 0.12 : 0.7, dx < 0 ? 0.7 : 0.12, 0.5, 0.8, wood);
      };
      chair(-1.25, 0);
      chair(0, -1.25);
      p.line([[q.x, q.y, 0], [q.x, q.y, 1]], '#3a3f43', 0.16);
      p.disk(q.x, q.y, 0.75, 1);
      p.g.fillStyle = '#f0e4d0';
      p.g.fill();
      if (s > 2.4) {
        const [px, py] = p.p(q.x + 0.2, q.y + 1.3, 0);
        drawFigure(p.g, px, py, clamp(s * 0.55, 1, 26), { job: 'phone', t: i, face: -1, vest: SHIRTS[(i * 2) % 6]!, skin: SKIN[i % 4]! });
      }
    }), 6);

  for (const [i, y] of PLANTERS.entries())
    add(EDGE - 0.8, y, () => sprites.draw(p, PLANTER_SOLIDS[i]!, () => {
      p.box(EDGE - 1.6, y - 3, 1.5, 6, 0, 0.8, wood);
      p.box(EDGE - 1.5, y - 2.9, 1.3, 5.8, 0.8, 0.8, [mix('#6fae72', c.roof, 0.2), mix('#4b8a56', c.left, 0.2), mix('#3a7048', c.right, 0.2)]);
      drawTree(p, EDGE - 0.8, y, 2.1, mix('#2c6b49', c.right, 0.2), mix('#5aa873', c.roof, 0.2));
    }), 10);

  for (const y of LAMPS)
    add(EDGE - 3, y, () => {
      p.line([[EDGE - 3, y, 0], [EDGE - 3, y, 5.4]], '#2c3034', 0.18);
      const [px, py] = p.p(EDGE - 3, y, 5.6);
      const glow = p.g.createRadialGradient(px, py, 0, px, py, s * 3);
      glow.addColorStop(0, 'rgba(255,232,170,.75)');
      glow.addColorStop(1, 'rgba(255,232,170,0)');
      p.g.fillStyle = glow;
      p.g.fillRect(px - s * 3, py - s * 3, s * 6, s * 6);
      p.g.fillStyle = '#fff3cf';
      p.g.beginPath();
      p.g.arc(px, py, s * 0.42, 0, Math.PI * 2);
      p.g.fill();
    }, 8);

  if (s > 1.3)
    for (const w of strollers) {
      const u = ((t * w.speed + w.phase) / w.reach) % 2;
      const back = u > 1;
      const y = Math.min(Y1 - 2, w.y + (back ? 2 - u : u) * w.reach);
      add(w.x, y, () => {
        const [px, py] = p.p(w.x, y);
        // Walking along +y goes left on screen
        drawFigure(p.g, px, py, clamp(s * 0.6, 1, 28), { job: 'walk', t: t + w.phase, face: back ? 1 : -1, vest: w.shirt, skin: w.skin });
      }, 8);
    }
}
