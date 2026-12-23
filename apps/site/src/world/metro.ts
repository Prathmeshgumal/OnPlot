import type { Add, Palette } from './city';
import { drawFigure } from '@onplot/drawings';
import { clamp, lerp, mix, type Painter, type Point, type Point3, type Shades } from '@onplot/drawings';
import { Frame, METRO_LINE, Path } from './pune';
import type { Solid, Sprites } from './sprites';

/** Pune Metro Line 3: an elevated line with real stations, drawn along its real route. */
const smooth = (line: readonly Point[]): Point[] =>
  line.flatMap((a, i) => {
    const b = line[i + 1];
    if (!b) return [a];
    const cut = (k: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    return i === 0 ? [a, cut(0.75)] : i === line.length - 2 ? [cut(0.25)] : [cut(0.25), cut(0.75)];
  });
const LINE = new Path(smooth(smooth(smooth(METRO_LINE))));
const RAIL = 10.2;
const SPAN = 8;
/** A pier under every third span. */
const PIER = 3;

const spans = Array.from({ length: Math.floor(LINE.length / SPAN) }, (_, i) => {
  const [a, b] = [LINE.spot(i * SPAN), LINE.spot((i + 1) * SPAN)];
  const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const f = new Frame({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dx: (b.x - a.x) / n, dy: (b.y - a.y) / n });
  const half = n / 2 + 0.3;
  const solid = (h: number): Solid => ({ outline: f.rect(-half, half, -5, 5), h });
  return { f, half, d: (i + 0.5) * SPAN, pier: i % PIER === 1, deck: solid(12), parapet: solid(12) };
});

const HALF_STATION = 60;
const BAY = 20;
/** The four real stations on this stretch. */
const STOPS = ([[-846, -559], [-240, -487], [88, -57], [601, 644]] as const)
  .map(([x, y]) => LINE.nearest(x, y).d)
  .sort((a, b) => a - b);
const inStation = (d: number, extra = 0) => STOPS.some((q) => Math.abs(q - d) < HALF_STATION + extra);
const bays = STOPS.flatMap((stop) =>
  [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => {
    const f = new Frame(LINE.spot(stop + k * BAY));
    const solid = (): Solid => ({ outline: f.rect(-BAY / 2 - 2, BAY / 2 + 2, -18, 18), h: 20 });
    return { f, k, back: solid(), front: solid() };
  }),
);

/** Is this spot on the ground covered by the track above it, as the viewer sees it? */
export const isUnderMetro = (x: number, y: number) => {
  const { d, gap } = nearTrack(x + 10, y + 10);
  return gap < (inStation(d) ? 14 : 5.5);
};
const nearTrack = (x: number, y: number) => {
  let best = { d: 0, gap: Infinity };
  for (const q of spans) {
    const gap = Math.hypot(q.f.o.x - x, q.f.o.y - y);
    if (gap < best.gap) best = { d: q.d, gap };
  }
  return best;
};

const PINK = '#e0488b';
const STEEL: Shades = ['#fbfcfd', '#e4e8ec', '#cdd4da'];

const TRACKS = [-2.2, 2.2];
/** Trains keep left, one behind the other, and wait at every station. */
const TRAIN = { car: 17, gap: 0.9, cars: 3, speed: 17, wait: 5, every: 21 };
const LENGTH = TRAIN.cars * (TRAIN.car + TRAIN.gap);

/** Stops of one run along the line, as [seconds, distance], speeding up and slowing down in between. */
function timetable(stops: readonly number[]) {
  const list: { from: number; to: number; start: number; end: number }[] = [];
  let [time, at] = [0, -LENGTH];
  for (const to of [...stops, LINE.length + LENGTH]) {
    const run = Math.abs(to - at) / TRAIN.speed;
    list.push({ from: at, to, start: time, end: time + run });
    time += run + TRAIN.wait;
    at = to;
  }
  return { list, total: time };
}
const RUNS = [timetable(STOPS), timetable(STOPS.map((d) => LINE.length - d).sort((a, b) => a - b))];

function position(run: (typeof RUNS)[number], time: number) {
  const leg = run.list.find((q) => time < q.end + TRAIN.wait) ?? run.list.at(-1)!;
  const k = clamp((time - leg.start) / (leg.end - leg.start));
  return lerp(leg.from, leg.to, k * k * (3 - 2 * k));
}

const octagon = (f: Frame, u: number, v: number, r: number): Point[] =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * 2 * Math.PI;
    return f.at(u + Math.cos(a) * r, v + Math.sin(a) * r);
  });

const along = (a: Point, b: Point) => (k: number, z: number): Point3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z];
const strip = (a: Point, b: Point, k0: number, k1: number, z0: number, z1: number): Point3[] => {
  const on = along(a, b);
  return [on(k0, z0), on(k1, z0), on(k1, z1), on(k0, z1)];
};
const up = (q: Point, z: number): Point3 => [...q, z];

/** What to draw: everything, or only what stands still, or only what moves. */
export type Part = 'all' | 'still' | 'moving';

export function drawMetro(p: Painter, sprites: Sprites, add: Add, t: number, c: Palette, dusk: number, lit: string, part: Part) {
  const s = p.v.s;
  const tone = (q: Shades, k = 0.16 + dusk * 0.26) => [mix(q[0], c.roof, k), mix(q[1], c.left, k), mix(q[2], c.right, k)] as Shades;
  const concrete = tone(['#e9e8e2', '#c3c5c2', '#a4a9a9']);
  const dark = tone(['#8f9797', '#6d7676', '#59625f']);
  const white = tone(STEEL);

  if (part !== 'moving') for (const { f, half, d, pier, deck, parapet } of spans) {
    const { x, y } = f.o;
    const near = f.near;
    // Pier and deck first, a little early so trains always sit on top
    add(x - 6, y - 6, () => sprites.draw(p, deck, () => {
      if (pier && !inStation(d, -6)) {
        p.prism(octagon(f, 0, 0, 1.15), 0, 7, concrete);
        p.prism(f.rect(-1.2, 1.2, -3.7, 3.7), 7, 1.2, concrete);
      }
      p.prism(f.rect(-half, half, -2.6, 2.6), 8.1, 1.4, dark);
      p.prism(f.rect(-half, half, -4.7, 4.7), 9.5, 0.6, concrete);
      if (s > 0.9) {
        for (const v of TRACKS) {
          p.poly(f.rect(-half, half, v - 1.3, v + 1.3).map((q) => up(q, RAIL - 0.08)), dark[1]);
          if (s > 2.6) {
            const sleepers: Point3[][] = [];
            for (let u = -half; u < half; u += 1.5) sleepers.push(f.rect(u, u + 0.45, v - 1.1, v + 1.1).map((q) => up(q, RAIL - 0.05)));
            p.quads(sleepers, concrete[1]);
          }
          for (const r of [-0.72, 0.72]) p.line([up(f.at(-half, v + r), RAIL), up(f.at(half, v + r), RAIL)], '#d5dde2', 0.15);
          // The third rail that powers the trains
          p.line([up(f.at(-half, v * 1.72), RAIL + 0.2), up(f.at(half, v * 1.72), RAIL + 0.2)], '#e3b53c', 0.18);
        }
      }
      p.prism(f.rect(-half, half, -near * 4.7, -near * 4.35), 10.1, 1.1, concrete);
    }), 40);
    // The parapet on this side hides the wheels, so it goes over the train
    if (!inStation(d, -6))
      add(x + 17, y + 17, () => sprites.draw(p, parapet, () => {
        p.prism(f.rect(-half, half, near * 4.35, near * 4.7), 10.1, 1.1, concrete);
        if (s > 2) {
          const side: [Point, Point] = [f.at(-half, near * 4.7), f.at(half, near * 4.7)];
          p.quads([strip(...side, 0.05, 0.95, 9.75, 11)], concrete[1]);
          p.poly(strip(...side, 0, 1, 10.42, 10.6), mix(PINK, c.right, 0.25));
        }
      }), 40);
  }

  if (part !== 'moving') for (const bay of bays) stationBay(p, sprites, add, bay, { concrete, dark, white, lit, c });

  if (part === 'still') return;
  RUNS.forEach((run, way) => {
    const first = (t + way * 9) % TRAIN.every;
    for (let time = first; time < run.total; time += TRAIN.every) {
      const head = position(run, time);
      for (let i = 0; i < TRAIN.cars; i++) {
        const from = head + LENGTH / 2 - (i + 1) * (TRAIN.car + TRAIN.gap) + TRAIN.gap / 2;
        if (from < 0 || from + TRAIN.car > LINE.length) continue;
        const [q0, q1] = [LINE.spot(way ? LINE.length - from : from), LINE.spot(way ? LINE.length - from - TRAIN.car : from + TRAIN.car)];
        const n = Math.hypot(q1.x - q0.x, q1.y - q0.y) || 1;
        const f = new Frame({ x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2, dx: (q1.x - q0.x) / n, dy: (q1.y - q0.y) / n });
        // On its own, a train has to stay out of sight under a station roof
        if (part === 'moving' && inStation(way ? LINE.length - from - TRAIN.car / 2 : from + TRAIN.car / 2, 10)) continue;
        add(f.o.x + 6, f.o.y + 6, () => drawCar(p, f, i, white, lit), 40);
      }
    }
  });
}

/** One coach. The first and last have a sloped nose with a dark windscreen. */
function drawCar(p: Painter, f: Frame, i: number, body: Shades, lit: string) {
  const s = p.v.s;
  const L = TRAIN.car / 2;
  const v = TRACKS[0]!;
  const [a, b] = [v - 1.45, v + 1.45];
  const z = RAIL + 0.35;
  const nose = i === 0 ? 1 : i === TRAIN.cars - 1 ? -1 : 0;
  const cone = () => {
    const [u0, u1] = [nose * L, nose * (L + 1.7)];
    const outline = [f.at(u0, a), f.at(u1, a + 0.45), f.at(u1, b - 0.45), f.at(u0, b)];
    if (nose < 0) outline.reverse();
    p.prism(outline, z, 1.5, body);
    p.prism(outline, z + 1.5, 1.5, ['#2a3640', '#1d2831', '#161f27']);
    const lamp = nose > 0 ? '#fff3c9' : '#ff5a4a';
    for (const w of [a + 0.75, b - 0.75]) {
      const [px, py] = p.p(...f.at(u1, w), z + 0.9);
      p.g.fillStyle = lamp;
      p.g.beginPath();
      p.g.arc(px, py, Math.max(0.9, s * 0.2), 0, Math.PI * 2);
      p.g.fill();
    }
  };
  // Draw the nose before the body when it points away from the viewer
  const away = nose * (f.o.dx + f.o.dy) < 0;
  if (nose && away) cone();
  const skirt = f.rect(-L + 0.3, L - 0.3, a + 0.15, b - 0.15);
  p.prism(skirt, RAIL, 0.5, ['#4b545b', '#3a4248', '#2d3439']);
  p.prism(f.rect(-L, L, a, b), z, 3.35, body, [], (q, r, color) => {
    if (Math.hypot(r[0] - q[0], r[1] - q[1]) < 6) return;
    p.poly(strip(q, r, 0, 1, z + 0.15, z + 0.75), PINK);
    p.poly(strip(q, r, 0, 1, z + 3.02, z + 3.2), PINK);
    if (s < 1.8) {
      p.poly(strip(q, r, 0.02, 0.98, z + 1.35, z + 2.5), '#33424d');
      return;
    }
    p.poly(strip(q, r, 0.015, 0.985, z + 1.25, z + 2.65), '#2b3842');
    const [windows, doors, gaps]: Point3[][][] = [[], [], []];
    for (let j = 0; j < 4; j++) {
      const m = (j + 0.5) / 4;
      doors!.push(strip(q, r, m - 0.042, m + 0.042, z + 0.15, z + 2.8));
      gaps!.push(strip(q, r, m - 0.032, m - 0.003, z + 1.3, z + 2.5), strip(q, r, m + 0.003, m + 0.032, z + 1.3, z + 2.5));
      windows!.push(strip(q, r, m - 0.115, m - 0.055, z + 1.4, z + 2.5), strip(q, r, m + 0.055, m + 0.115, z + 1.4, z + 2.5));
    }
    p.quads(windows!, lit);
    p.quads(doors!, mix(color, '#ffffff', 0.35));
    p.quads(gaps!, mix(lit, '#8fb6c4', 0.35));
  });
  if (s > 1.4)
    for (const u of [-L * 0.55, L * 0.55]) p.prism(f.rect(u - 2, u + 2, v - 0.85, v + 0.85), z + 3.35, 0.4, ['#dfe5e8', '#b3bcc2', '#99a4ab']);
  if (nose && !away) cone();
}

interface Look {
  concrete: Shades;
  dark: Shades;
  white: Shades;
  lit: string;
  c: Palette;
}

const PLATFORM = 11.4;
const ROOF = { side: 12.4, low: 15.4, rise: 4 };
const arch = (v: number) => ROOF.low + ROOF.rise * (1 - (v / ROOF.side) ** 2);
const PEOPLE = ['#e8574a', '#5b9bd5', '#f2efe6', '#8f6fc4', '#ffb03b'];

function stationBay(p: Painter, sprites: Sprites, add: Add, { f, k, back, front }: (typeof bays)[number], { concrete, dark, white, lit, c }: Look) {
  const s = p.v.s;
  const near = f.near;
  const L = BAY / 2 + 0.1;
  const { x, y } = f.o;
  const seed = Math.round(k * 2 + 5);

  const column = (v: number) => {
    p.prism(f.rect(-0.35, 0.35, v - 0.35, v + 0.35), PLATFORM, arch(v) - PLATFORM - 0.2, white);
    // Branches holding up the roof
    for (const u of [-4.5, 4.5]) p.line([up(f.at(0, v), PLATFORM + 2.4), up(f.at(u, v * 1.25), arch(v * 1.25) - 0.2)], white[1], 0.36);
  };
  const waiting = (v: number, i: number) => {
    if (s < 2) return;
    const u = -7 + ((i * 37 + seed * 11) % 14);
    const [px, py] = p.p(...f.at(u, v), PLATFORM);
    drawFigure(p.g, px, py, clamp(s * 0.55, 1, 26), { job: i % 2 ? 'phone' : 'walk', t: i * 0.4, face: i % 3 ? 1 : -1, vest: PEOPLE[(i + seed) % 5]!, skin: '#a9673f' });
  };

  add(x - 17, y - 17, () => sprites.draw(p, back, () => {
    for (const v of [-7.5, 7.5]) p.prism(octagon(f, 0, v, 0.95), 0, 5, concrete);
    p.prism(f.rect(-1.1, 1.1, -9, 9), 4.2, 0.9, concrete);
    // Ticket hall under the tracks, walled in glass
    p.prism(f.rect(-L, L, -9.4, 9.4), 5, 4.3, concrete, [], (q, r, color) => {
      if (Math.hypot(r[0] - q[0], r[1] - q[1]) < 12) return;
      const panes: Point3[][] = [];
      for (let i = 0; i < 7; i++) panes.push(strip(q, r, (i + 0.07) / 7, (i + 0.93) / 7, 5.8, 8.7));
      p.quads(panes, mix(lit, mix(color, '#24414f', 0.6), 0.45));
    });
    p.prism(f.rect(-L, L, -4.4, 4.4), 9.3, 0.8, dark);
    p.prism(f.rect(-L, L, -near * 11.6, -near * 4.1), 9.3, PLATFORM - 9.3, concrete);
    // Back wall and far columns
    const [q, r] = [f.at(-L, -near * 11.4), f.at(L, -near * 11.4)];
    p.poly(strip(q, r, 0, 1, PLATFORM, PLATFORM + 1.3), white[1]);
    p.poly(strip(q, r, 0, 1, PLATFORM + 1.3, PLATFORM + 1.75), mix(PINK, c.right, 0.2));
    column(-near * 9);
    waiting(-near * 6.4, 0);
    waiting(-near * 7.6, 1);
    for (const v of TRACKS)
      for (const w of [-0.72, 0.72]) p.line([up(f.at(-L, v + w), RAIL), up(f.at(L, v + w), RAIL)], '#d5dde2', 0.15);
  }), 50);

  add(x + 17, y + 17, () => sprites.draw(p, front, () => {
    // Near platform, after the train standing behind it
    p.prism(f.rect(-L, L, near * 4.1, near * 11.6), 9.3, PLATFORM - 9.3, concrete, [], (q, r) => {
      if (Math.hypot(r[0] - q[0], r[1] - q[1]) > 12) p.poly(strip(q, r, 0, 1, 10.1, 10.75), mix(PINK, c.right, 0.15));
    });
    p.poly(f.rect(-L, L, near * 4.7, near * 5.1).map((q) => up(q, PLATFORM + 0.02)), '#e9c34a');
    // Half-height glass doors along the edge
    const edge: [Point, Point] = [f.at(-L, near * 4.3), f.at(L, near * 4.3)];
    p.poly(strip(...edge, 0, 1, PLATFORM, PLATFORM + 1.5), 'rgba(190,226,235,.32)');
    p.line([up(edge[0], PLATFORM + 1.5), up(edge[1], PLATFORM + 1.5)], white[0], 0.14);
    waiting(near * 6.6, 2);
    waiting(near * 7.6, 3);
    waiting(near * 6.2, 4);
    column(near * 9);
    p.line([up(f.at(-L, near * 11.4), PLATFORM + 1.1), up(f.at(L, near * 11.4), PLATFORM + 1.1)], white[1], 0.16);

    // Curved roof in long strips, from the far side to this one
    const n = 8;
    for (let i = 0; i < n; i++) {
      const [v0, v1] = [i, i + 1].map((q) => -near * ROOF.side + (near * 2 * ROOF.side * q) / n) as [number, number];
      const shade = i / (n - 1);
      const skylight = i === 3 || i === 4;
      const color = skylight ? mix(mix(lit, white[0], 0.5), c.roof, 0.25) : mix(white[0], dark[1], 0.08 + shade * 0.42);
      p.poly([up(f.at(-L, v0), arch(v0)), up(f.at(L, v0), arch(v0)), up(f.at(L, v1), arch(v1)), up(f.at(-L, v1), arch(v1))], color);
    }
    for (const u of [-L, 0]) {
      const rib: Point3[] = [];
      for (let i = 0; i <= n; i++) {
        const v = -near * ROOF.side + (near * 2 * ROOF.side * i) / n;
        rib.push(up(f.at(u, v), arch(v) + 0.12));
      }
      p.line(rib, white[0], 0.38);
    }
    const brim: [Point, Point] = [f.at(-L, near * ROOF.side), f.at(L, near * ROOF.side)];
    p.poly(strip(...brim, 0, 1, ROOF.low - 0.75, ROOF.low + 0.05), mix(PINK, c.right, 0.12));

    if (k === 0.5) entrance(p, f, near, concrete, white, lit);
  }), 50);
}

/** Covered stairs from the street up to the ticket hall, and a glass lift beside them. */
function entrance(p: Painter, f: Frame, near: number, concrete: Shades, white: Shades, lit: string) {
  const [v0, v1] = [near * 12.6, near * 16.4];
  const [low, high] = [-9, 5];
  const z = (u: number) => clamp((u - low) / (high - low)) * 5.2;
  const steps = 12;
  p.prism(f.rect(high, high + 4, near * 9.4, v1), 4.6, 0.7, concrete);
  p.prism(f.rect(high + 1.4, high + 2.6, near * 14, near * 15.2), 0, 4.6, concrete);
  for (let i = 0; i < steps; i++) {
    const u = low + ((high - low) * i) / steps;
    const next = low + ((high - low) * (i + 1)) / steps;
    p.poly([up(f.at(u, v0), z(next)), up(f.at(next, v0), z(next)), up(f.at(next, v1), z(next)), up(f.at(u, v1), z(next))], i % 2 ? concrete[0] : concrete[1]);
  }
  p.poly([up(f.at(low, v1), 0), up(f.at(high, v1), 0), up(f.at(high, v1), 5.2)], concrete[2]);
  p.poly([up(f.at(low, v1), 0.2), up(f.at(high, v1), 5.2), up(f.at(high, v1), 8), up(f.at(low, v1), 3)], 'rgba(190,226,235,.34)');
  p.poly([up(f.at(low - 1, v0), 3), up(f.at(high, v0), 8.2), up(f.at(high, v1), 8.2), up(f.at(low - 1, v1), 3)], white[0]);
  p.prism(f.rect(high + 4.4, high + 7.2, near * 12.6, near * 15.4), 0, 9.6, [white[0], mix(lit, '#7fb0bd', 0.55), mix(lit, '#5f94a3', 0.6)]);
}
