import type { Job } from './figure';

export type SiteKind = 'tower' | 'pour' | 'scaffold' | 'dig' | 'houses';

export interface Site {
  id: SiteKind;
  name: string;
  place: string;
  work: string;
  x: number;
  y: number;
  /** Check-in radius in metres. */
  r: number;
}

/** Sample sites and people. None of this is real customer data. */
// Each is on a real empty plot, in about the right direction from Balewadi.
export const SITES: readonly Site[] = [
  { id: 'tower', name: 'Plot 7', place: 'Hinjewadi', work: 'Raising the frame', x: -580, y: -460, r: 46 },
  { id: 'dig', name: 'Station Plaza', place: 'Balewadi', work: 'Digging beside the metro', x: 185, y: 33, r: 44 },
  { id: 'pour', name: 'Market Hall', place: 'Baner', work: 'Pouring the floor slab', x: -16, y: 200, r: 42 },
  { id: 'scaffold', name: 'Lake View', place: 'Wakad', work: 'Finishing the outside', x: -250, y: -640, r: 42 },
  { id: 'houses', name: 'Green Row', place: 'Aundh', work: 'Building a row of homes', x: 200, y: -364, r: 40 },
];

export interface Worker {
  id: string;
  name: string;
  role: string;
  site: SiteKind;
  job: Job;
  /** Metres from the middle of the site; this is where they checked in. */
  x: number;
  y: number;
  z?: number;
  /** Carriers walk between (x, y) and this point. */
  to?: readonly [number, number];
  face?: 1 | -1;
  /** Minutes after midnight. */
  in: number;
  out: number;
  accuracy: number;
  hat: string;
  vest: string;
  skin: string;
  fakeGps?: boolean;
}

export const at = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h! * 60 + m!;
};

const HAT = { y: '#ffd21f', w: '#ffffff', o: '#ff8a3c', b: '#5bb8ff', r: '#f0564a' };
const VEST = ['#ff7a1a', '#f4d21f', '#ff6a3c'];
const SKIN = ['#a9673f', '#8d5432', '#c08457', '#74452b'];

type Row = [
  name: string,
  role: string,
  job: Job,
  x: number,
  y: number,
  inn: string,
  out: string,
  hat: keyof typeof HAT,
  more?: Partial<Worker>,
];

const ROWS: Record<SiteKind, Row[]> = {
  tower: [
    ['Ramesh', 'Helper', 'dig', 37, 17, '8:02', '17:41', 'y', { face: -1, accuracy: 6 }],
    ['Sunita', 'Mason', 'brick', -5, 28, '7:58', '17:34', 'o', { accuracy: 5 }],
    ['Anil', 'Helper', 'carry', 26, 27, '7:51', '17:46', 'y', { to: [6, 33] }],
    ['Lakshmi', 'Helper', 'carry', -32, 10, '7:49', '17:38', 'y', { to: [-19, 27] }],
    ['Joseph', 'Bar bender', 'hammer', -7, 5, '7:44', '18:02', 'b', { z: 25.4 }],
    ['Ravi', 'Welder', 'weld', 7, 7, '7:55', '17:52', 'r', { z: 25.4 }],
    ['Meena', 'Site supervisor', 'signal', 37, -4, '7:36', '18:10', 'w', { face: -1 }],
  ],
  pour: [
    ['Imran', 'Concrete finisher', 'rake', 4, 4, '7:55', '17:30', 'y', { z: 1.6, fakeGps: true, accuracy: 12, face: -1 }],
    ['Santosh', 'Concrete finisher', 'rake', -12, 7, '7:47', '17:35', 'y', { z: 1.6 }],
    ['Kavita', 'Helper', 'rake', -7, -7, '7:52', '17:33', 'o', { z: 1.6 }],
    ['Prakash', 'Bar bender', 'hammer', 14, -9, '7:40', '17:48', 'b', { z: 1.6 }],
    ['Gita', 'Helper', 'carry', 27, -12, '7:59', '17:37', 'y', { to: [27, 18] }],
    ['Vijay', 'Pump operator', 'signal', 2, 27, '7:31', '17:55', 'w', { face: -1 }],
  ],
  scaffold: [
    ['Asha', 'Painter', 'hammer', -5, 10.4, '7:53', '17:32', 'o', { z: 16 }],
    ['Mohan', 'Plasterer', 'rake', 5, 10.4, '7:50', '17:36', 'y', { z: 32 }],
    ['Suresh', 'Scaffolder', 'weld', 7, 10.4, '7:42', '17:44', 'r', { z: 8 }],
    ['Rekha', 'Helper', 'carry', -28, 8, '7:57', '17:39', 'y', { to: [-10, 27] }],
    ['Yusuf', 'Helper', 'dig', 18, 23, '7:56', '17:45', 'y'],
    ['Nitin', 'Site supervisor', 'signal', 29, 6, '7:34', '18:05', 'w', { face: -1 }],
  ],
  dig: [
    ['Dinesh', 'Site supervisor', 'signal', 17, 24, '7:38', '19:12', 'w', { face: -1, accuracy: 7 }],
    ['Ganesh', 'Helper', 'dig', -12, -8, '7:54', '17:31', 'y', { z: -7 }],
    ['Farida', 'Helper', 'dig', -3, -11, '7:58', '17:29', 'o', { z: -7, face: -1 }],
    ['Kiran', 'Surveyor', 'phone', -31, 2, '7:46', '17:40', 'b'],
    ['Bala', 'Helper', 'carry', -26, 18, '7:59', '17:35', 'y', { to: [-4, 31] }],
  ],
  houses: [
    ['Pooja', 'Mason', 'brick', -12, 21, '7:52', '17:33', 'o'],
    ['Arjun', 'Mason', 'brick', 1, 14, '7:48', '17:37', 'y', { face: -1 }],
    ['Thomas', 'Carpenter', 'hammer', 11, -9, '7:43', '17:42', 'b'],
    ['Shanti', 'Helper', 'carry', 20, 25, '7:57', '17:30', 'y', { to: [2, 31] }],
    ['Deepak', 'Helper', 'dig', 28, 6, '7:55', '17:34', 'y'],
    ['Leela', 'Site supervisor', 'signal', -34, 8, '7:35', '18:00', 'w'],
  ],
};

export const WORKERS: readonly Worker[] = SITES.flatMap((site, s) =>
  ROWS[site.id].map(([name, role, job, x, y, inn, out, hat, more], i): Worker => ({
    id: name.toLowerCase(),
    name,
    role,
    site: site.id,
    job,
    x,
    y,
    in: at(inn),
    out: at(out),
    accuracy: 5 + ((i * 3 + s) % 7),
    hat: HAT[hat],
    vest: VEST[(i + s) % VEST.length]!,
    skin: SKIN[(i * 3 + s) % SKIN.length]!,
    ...more,
  })),
);

export const siteOf = (w: Worker) => SITES.find((s) => s.id === w.site)!;
export const workerById = (id: string | null) => WORKERS.find((w) => w.id === id);

const DAY = 24 * 60;
export const timeOfDay = (minutes: number) => ((minutes % DAY) + DAY) % DAY;
export const isWorking = (w: Worker, minutes: number) => {
  const m = timeOfDay(minutes);
  return m >= w.in && m < w.out;
};
export const workingCount = (site: SiteKind, minutes: number) =>
  WORKERS.filter((w) => w.site === site && isWorking(w, minutes)).length;

export function formatTime(minutes: number): string {
  const m = Math.floor(timeOfDay(minutes));
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Time since check-in, e.g. "3h 26m 14s". */
export function formatWorked(w: Worker, minutes: number): string {
  const s = Math.max(0, Math.floor((timeOfDay(minutes) - w.in) * 60));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}h ${pad(Math.floor(s / 60) % 60)}m ${pad(s % 60)}s`;
}

export interface Placement {
  x: number;
  y: number;
  z: number;
  job: Job;
  face: 1 | -1;
}

const WALK_SPEED = 5;
const PAUSE = 1.5;

/** Where a worker is and what they are doing t seconds into the animation. */
export function placeWorker(w: Worker, t: number): Placement {
  const z = w.z ?? 0;
  if (!w.to) return { x: w.x, y: w.y, z, job: w.job, face: w.face ?? 1 };
  const [tx, ty] = w.to;
  const leg = Math.hypot(tx - w.x, ty - w.y) / WALK_SPEED;
  const u = (t + w.in * 1.7) % (2 * (leg + PAUSE));
  const back = u > leg + PAUSE;
  const k = Math.min(1, (back ? u - leg - PAUSE : u) / leg);
  const along = back ? 1 - k : k;
  // On screen, moving right means x - y grows.
  const right = tx - w.x - (ty - w.y) > 0 !== back;
  return {
    x: w.x + (tx - w.x) * along,
    y: w.y + (ty - w.y) * along,
    z,
    job: back ? 'walk' : 'carry',
    face: right ? 1 : -1,
  };
}
