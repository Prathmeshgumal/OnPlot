/**
 * The crane behind the owner, worked out in 3D and drawn as flat shapes.
 * x goes right, y goes down as on the screen, z comes towards the viewer. The mast stands at x 0, z 0.
 */
type Point = [x: number, y: number, z: number];
export type Shape = { d: string; fill?: string; stroke?: string; width?: number; opacity?: number };

/** The viewer stands on the ground, so far things sink towards this height. */
const EYE_Y = 800;
const EYE_Z = 1500;
const near = (z: number) => EYE_Z / (EYE_Z - z);
export const project = ([x, y, z]: Point) => [x * near(z), EYE_Y + (y - EYE_Y) * near(z)] as const;

const text = (p: Point) => project(p).map((n) => n.toFixed(1)).join(' ');
const line = (...points: Point[]) => `M${points.map(text).join('L')}`;
const face = (...points: Point[]) => `${line(...points)}Z`;

const DARK = [196, 106, 30];
const LIGHT = [240, 168, 82];
const STEEL = [DARK, LIGHT];
/** Girders, and the building's frame made of them. */
const GIRDER = [[128, 50, 22], [206, 98, 48]];
const FRAME = '#c9672f';
const TROLLEY = [[120, 58, 20], [214, 124, 48]];
/** 0 is in shade, 1 in full light. */
const shade = (k: number, [dark, light] = STEEL) => `rgb(${dark!.map((c, i) => Math.round(c + (light![i]! - c) * Math.min(1, Math.max(0, k)))).join(' ')})`;

/** Turns a spot on the arm into the scene: u along the arm, w sideways from it. */
const turned = (angle: number, x = 0, z = 0) => (u: number, y: number, w: number): Point => [
  x + u * Math.cos(angle) + w * Math.sin(angle),
  y,
  z + w * Math.cos(angle) - u * Math.sin(angle),
];

/** All six sides of a box, always in the same order; the ones facing away are empty. */
function box(angle: number, [u0, u1]: number[], [y0, y1]: number[], [w0, w1]: number[], opacity = 1, x = 0, z = 0, paint = STEEL): Shape[] {
  const at = turned(angle, x, z);
  const p = (u: number, y: number, w: number) => at([u0!, u1!][u]!, [y0!, y1!][y]!, [w0!, w1!][w]!);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const lit = (nx: number, nz: number) => 0.45 + 0.4 * nz - 0.35 * nx;
  const sides: [Point[], number][] = [
    [[p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], lit(s, c)],
    [[p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)], lit(-s, -c)],
    [[p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)], lit(c, -s)],
    [[p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], lit(-c, s)],
    [[p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)], 0],
    [[p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], 1],
  ];
  return sides.map(([points, light]) => {
    const q = points.map(project);
    const area = q.reduce((sum, [x, y], i) => sum + x * q[(i + 1) % 4]![1] - q[(i + 1) % 4]![0] * y, 0);
    return { d: area > 0 ? face(...points) : '', fill: shade(light, paint), opacity };
  });
}

/** Seconds for one girder to go from the truck to the top of the building. */
export const ROUND = 28;
const LEFT = (118 * Math.PI) / 180;
const FAR_OUT = 385;
/** Where the truck stops, under the arm. */
const PICKUP = turned(LEFT)(FAR_OUT, 0, 0);
/** Where the ground is on the screen, and the truck's bed above it. */
export const GROUND = 976;
export const BED = GROUND - 42;
/** The middle of the truck's bed on the screen. */
export const PARKED = project(PICKUP)[0];
/** How far the hook goes down for a girder lying on the bed. */
const DOWN = EYE_Y + (BED - EYE_Y) / near(PICKUP[2]) - 252;
const UP = -55;
/** The new top floor of the building, one storey above the last. */
const BACK = -170;
const TOP = 266;
const SITS = TOP - 252;
/** Where each girder goes: the back of the frame first, then the front. */
const PLACES = [[182, BACK], [338, BACK], [182, 0], [338, 0]] as const;

const ease = (k: number) => k * k * (3 - 2 * k);
/** Follows [second, value] pairs, slowing down at each. */
function follow(t: number, ...keys: [number, number][]) {
  const i = keys.findIndex(([at]) => at > t);
  if (i < 1) return keys[i === 0 ? 0 : keys.length - 1]![1];
  const [[t0, a], [t1, b]] = [keys[i - 1]!, keys[i]!];
  return a + (b - a) * ease((t - t0) / (t1 - t0));
}

/**
 * One round: the crane lifts a girder off the truck, sets it on the frame and comes back, while the truck fetches the
 * next one. The new girder arrives where the lifted one started, so rounds join up. Four rounds finish the floor.
 */
export function pose(seconds: number) {
  const t = seconds % ROUND;
  const round = Math.floor(seconds / ROUND) % PLACES.length;
  const [x, z] = PLACES[round]!;
  const [angle, reach] = [Math.atan2(-z, x), Math.hypot(x, z)];
  const done = t >= 16.4;
  return {
    angle: follow(t, [7.5, LEFT], [13.5, angle], [18.2, angle], [23, LEFT]),
    reach: follow(t, [8.5, FAR_OUT], [13.5, reach], [18.4, reach], [22.5, FAR_OUT]),
    drop: follow(t, [1.6, DOWN], [8, UP], [13, UP], [15.8, SITS], [16.8, SITS], [18.4, UP], [22.5, UP], [27.2, DOWN]),
    // Turned end-on while it passes the headline
    yaw: follow(t, [1.8, 0], [3.8, 1.4], [8, 1.4], [13, 0]),
    sway: Math.sin(t * 1.7) * follow(t, [7, 0], [9, 12], [13.5, 0], [18.4, 0], [20, 10], [23, 0]),
    lifted: done ? 0 : 1,
    round,
    placed: round + (done ? 1 : 0),
    // The finished floor goes quietly while the crane is turned away, and the work starts over
    kept: round === PLACES.length - 1 ? follow(t, [23, 1], [27, 0]) : 1,
    /** How far the truck is from where it stops. */
    truck: follow(t, [5, 0], [11, -1250], [13, -1250], [21, 0]),
    loaded: t > 12,
    riggers: (t < 1.8 || t > 26.6 ? 'hook' : t < 9 ? 'signal' : 'stand') as 'hook' | 'signal' | 'stand',
  };
}
/** What people who prefer less motion see: half the floor built, and the next girder arriving. */
export const STILL = 2 * ROUND + 14.5;

/** A steel I-beam, lying along x at angle yaw. Seen from below up high, and from above near the ground. */
function girder(yaw: number, drop: number, x: number, z: number, opacity: number): Shape[] {
  const part = (y0: number, y1: number, half: number) => box(yaw, [-78, 78], [y0 + drop, y1 + drop], [-half, half], opacity, x, z, GIRDER);
  const [top, web, bottom] = [part(228, 233, 12), part(233, 247, 2.5), part(247, 252, 12)];
  return 240 + drop < EYE_Y ? [...top, ...web, ...bottom] : [...bottom, ...web, ...top];
}
/** The girder on the truck, as it looks when the truck has stopped. */
export const cargo = () => girder(0, DOWN, PICKUP[0], PICKUP[2], 1);

const CELLS = 12;
const TIP = 620;

function arm(angle: number): Shape[] {
  const at = turned(angle);
  const parts: Shape[] = [];
  // In lengths, so the far end is drawn thinner and paler
  for (let part = 0; part < 4; part++) {
    const cells = Array.from({ length: CELLS / 4 + 1 }, (_, i) => 20 + ((TIP - 20) * (part * (CELLS / 4) + i)) / CELLS);
    const [a, b] = [cells[0]!, cells.at(-1)!];
    const half = (TIP - 20) / CELLS / 2;
    const k = near(at((a + b) / 2, 0, 0)[2]);
    const stroke = shade(0.55 + (1 - k) * 1.3);
    const zigzag = (w: number) => line(...cells.flatMap((u, i) => (i < cells.length - 1 ? [at(u, 96, w), at(u + half, 70, 0)] : [at(u, 96, w)])));
    parts.push(
      { d: face(at(a, 96, -15), at(b, 96, -15), at(b, 96, 15), at(a, 96, 15)), fill: shade(0.3), opacity: 0.45 },
      { d: zigzag(-15) + zigzag(15) + cells.map((u) => line(at(u, 96, -15), at(u, 96, 15))).join(''), stroke, width: 3 * k },
      { d: line(at(a, 96, -15), at(b, 96, -15)) + line(at(a, 96, 15), at(b, 96, 15)) + line(at(a, 70, 0), at(Math.min(b, TIP - half), 70, 0)), stroke, width: 5.5 * k },
    );
  }
  parts.push({ d: line(at(0, 26, 0), at(300, 70, 0)) + line(at(0, 26, 0), at(570, 70, 0)), stroke: shade(0.55), width: 4 });
  return parts;
}

function load({ angle, reach, drop, sway, yaw, lifted }: ReturnType<typeof pose>): Shape[] {
  const at = turned(angle);
  const hook = at(reach, 190 + drop, sway);
  const corner = turned(yaw, hook[0], hook[2]);
  return [
    { d: line(at(reach, 116, 0), hook), stroke: shade(0), width: 4 },
    { d: line(corner(-50, 228 + drop, 0), hook, corner(50, 228 + drop, 0)), stroke: shade(0), width: 3, opacity: lifted },
    ...girder(yaw, drop, hook[0], hook[2], lifted),
    { d: `${line(hook, hook)}h.1`, stroke: shade(0), width: 12 },
  ];
}

/** Runs along the underside of the arm on four wheels; the cable hangs from it. */
function trolley({ angle, reach }: ReturnType<typeof pose>): Shape[] {
  const at = turned(angle);
  const wheels = [-13, 13].flatMap((u) => [-15, 15].map((w) => line(at(reach + u, 97, w), at(reach + u, 107, w)))).join('');
  return [{ d: wheels, stroke: shade(0), width: 6 }, ...box(angle, [reach - 20, reach + 20], [104, 117], [-15, 15], 1, 0, 0, TROLLEY)];
}

function mast(): Shape[] {
  const at = turned(0.5);
  const legs = [at(-16, 0, -16), at(16, 0, -16), at(16, 0, 16), at(-16, 0, 16)];
  const leg = (i: number, y: number): Point => [legs[i]![0], y, legs[i]![2]];
  const lattice = (a: number, b: number) =>
    line(...Array.from({ length: 24 }, (_, i) => leg(i % 2 ? b : a, 1000 - i * 39)));
  return [
    { d: lattice(0, 1) + lattice(1, 2), stroke: shade(0.85), width: 3 },
    { d: line(leg(1, 1000), leg(1, 100)), stroke: shade(0.75), width: 4.5 },
    { d: lattice(3, 2) + lattice(0, 3), stroke: shade(0.45), width: 3.5 },
    { d: [0, 2, 3].map((i) => line(leg(i, 1000), leg(i, 100))).join(''), stroke: shade(0.4), width: 6 },
  ];
}

function counterweight(angle: number): Shape[] {
  const at = turned(angle);
  const rail = (w: number) => line(at(0, 96, w), at(-200, 96, w));
  return [
    { d: line(at(-14, 96, -14), at(0, 26, 0), at(14, 96, 14)) + line(at(14, 96, -14), at(0, 26, 0), at(-14, 96, 14)), stroke: shade(0.4), width: 5.5 },
    { d: line(at(0, 26, 0), at(-180, 96, -14)) + line(at(0, 26, 0), at(-180, 96, 14)), stroke: shade(0.55), width: 4 },
    { d: face(at(0, 96, -16), at(-200, 96, -16), at(-200, 96, 16), at(0, 96, 16)), fill: shade(0.15) },
    { d: rail(-16) + rail(16), stroke: shade(0.4), width: 6 },
    ...box(angle, [-196, -136], [98, 144], [-24, 24]),
    ...box(angle, [-22, 22], [94, 108], [-22, 22]),
    ...box(angle, [12, 50], [104, 148], [16, 48]),
  ];
}

const COLUMNS = [104, 182, 260, 338, 416];
const OPEN_FLOORS = [330, 394, 458, 522, 586];
const NEW_COLUMNS: Shape = { d: COLUMNS.map((x) => line([x, TOP, 0], [x, 330, 0])).join(''), stroke: FRAME, width: 9 };
const MAST = mast();
const PLACED = PLACES.map(([x, z]) => girder(0, SITS, x, z, 1));

/** Everything that moves, back to front. The arm only ever swings behind the mast. */
export function crane(seconds: number): Shape[] {
  const now = pose(seconds);
  const placed = PLACED.map((shapes, i) => (i >= now.placed ? [] : now.kept === 1 ? shapes : shapes.map((shape) => ({ ...shape, opacity: now.kept }))));
  const hanging = load(now);
  const behind = now.round < 2;
  return [
    ...arm(now.angle),
    ...trolley(now),
    ...placed.slice(0, 2).flat(),
    ...(behind ? hanging : []),
    NEW_COLUMNS,
    ...placed.slice(2).flat(),
    ...(behind ? [] : hanging),
    ...MAST,
    ...counterweight(now.angle),
  ].filter((shape) => shape.d && shape.opacity !== 0);
}

/** The half-built tower, in the same view: a steel frame with a back row of columns, and finished floors below. */
export function tower(): Shape[] {
  const columns = (z: number, top: number) => COLUMNS.map((x) => line([x, top, z], [x, 586, z])).join('');
  return [
    { d: columns(BACK, TOP), stroke: '#dd8a45', width: 7 },
    ...OPEN_FLOORS.flatMap((y): Shape[] => [
      { d: face([92, y, 0], [428, y, 0], [428, y, BACK], [92, y, BACK]), fill: '#efa04a' },
      { d: line([92, y, 0], [428, y, 0]), stroke: FRAME, width: 12 },
    ]),
    { d: columns(0, 330), stroke: FRAME, width: 9 },
    { d: face([92, 586, 0], [92, 586, BACK], [92, 1000, BACK], [92, 1000, 0]), fill: '#d98a38' },
    { d: face([92, 586, 0], [428, 586, 0], [428, 1000, 0], [92, 1000, 0]), fill: '#eda655' },
    { d: line([92, 586, 0], [428, 586, 0]), stroke: FRAME, width: 12 },
  ];
}
