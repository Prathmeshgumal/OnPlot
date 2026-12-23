import { clamp, ease, lerp, type View } from '@onplot/drawings';
import { at, SITES, WORKERS, type SiteKind } from './people';

export type StopId = 'hero' | 'checkin' | 'hours' | 'review' | 'reminder' | 'export' | 'owner';

/** Where to stand to see the Balewadi site, the metro and the offices behind it together. */
export const VIEWPOINT = { x: 104, y: -50, span: 262 } as const;

export interface Screen {
  w: number;
  h: number;
  mobile: boolean;
}

interface Stop {
  id: StopId;
  /** What the camera looks at, and how many metres fit across the screen height. */
  look: readonly [number, number];
  span: number;
  /** Clock readings while the camera rests here, as [hold, minutes]. */
  clock: readonly (readonly [number, number])[];
  /** This worker's card opens by itself at this stop. */
  focus?: string;
}

const spot = (site: SiteKind, x: number, y: number): [number, number] => {
  const s = SITES.find((q) => q.id === site)!;
  return [s.x + x, s.y + y];
};
const worker = (id: string): [number, number] => {
  const w = WORKERS.find((q) => q.id === id)!;
  return spot(w.site, w.x, w.y);
};
const DAY = 24 * 60;
export const OPENING = at('11:24');
/** The app marks days without a check-out just after midnight. */
const MISSED = DAY + at('0:06');

/** The app's map card on the owner's phone, on a 360 x 720 screen. */
export const APP = { width: 360, height: 720, mapTop: 276, mapHeight: 260 } as const;
/** What the owner's map is centred on, and app pixels per metre, so all five sites fit. */
export const OWNER_MAP = { x: -112, y: -285, scale: 0.3 } as const;

export const STOPS: readonly Stop[] = [
  { id: 'hero', look: [VIEWPOINT.x, VIEWPOINT.y], span: VIEWPOINT.span, clock: [[0, OPENING]] },
  { id: 'checkin', look: spot('tower', 44, 12), span: 70, clock: [[0, at('7:59')], [1, at('8:02') + 0.5]] },
  { id: 'hours', look: worker('sunita'), span: 46, clock: [[0, at('9:10')], [1, at('15:40')]], focus: 'sunita' },
  { id: 'review', look: worker('imran'), span: 84, clock: [[0, at('16:20')], [1, at('16:40')]], focus: 'imran' },
  { id: 'reminder', look: spot('dig', -10, 2), span: 138, clock: [[0, at('19:00')], [0.4, at('19:08')], [0.6, MISSED], [1, MISSED + 5]] },
  { id: 'export', look: spot('scaffold', 0, -8), span: 120, clock: [[0, DAY + at('9:30')], [1, DAY + at('10:00')]] },
  { id: 'owner', look: [OWNER_MAP.x, OWNER_MAP.y], span: 292, clock: [[0, DAY + at('10:40')], [1, DAY + OPENING]] },
];

export interface Range {
  start: number;
  end: number;
}

export interface Moment {
  /** Index of the stop we are at, or heading to. */
  index: number;
  /** 0 to 1 while flying in from the previous stop, then 1. */
  travel: number;
  /** 0 to 1 while resting at this stop. */
  hold: number;
}

export function momentAt(scroll: number, ranges: readonly Range[]): Moment {
  let index = 0;
  for (let i = 1; i < ranges.length; i++) if (scroll > ranges[i - 1]!.end) index = i;
  const here = ranges[index];
  if (!here) return { index: 0, travel: 1, hold: 0 };
  const from = index > 0 ? ranges[index - 1]!.end : here.start;
  return {
    index,
    travel: here.start > from ? clamp((scroll - from) / (here.start - from)) : 1,
    hold: here.end > here.start ? clamp((scroll - here.start) / (here.end - here.start)) : 0,
  };
}

/** Width of the part of the map that ends up on the owner's phone. */
export const phoneCrop = (s: Screen, aspect: number) => {
  const height = Math.min(s.h, s.w / aspect);
  return { width: height * aspect, height };
};
export const PHONE_ASPECT = 0.5;

function shot(stop: Stop, s: Screen): View {
  const [x, y] = stop.look;
  if (stop.id === 'owner')
    return { x, y, s: Math.max(s.w / 620, s.h / stop.span), ax: s.w / 2, ay: s.h * 0.5 };
  // Leave the right half of a small screen for Ramesh's phone
  if (stop.id === 'checkin' && s.mobile) return { x, y, s: s.w / 88, ax: s.w * 0.17, ay: s.h * 0.4 };
  if (stop.id === 'hero')
    return s.mobile
      ? { x, y, s: s.w / 235, ax: s.w / 2, ay: s.h * 0.27 }
      : { x, y, s: s.h / stop.span, ax: s.w * 0.6, ay: s.h * 0.45 };
  return s.mobile
    ? { x, y, s: Math.min((s.h * 0.62) / stop.span, s.w / (stop.span * 0.8)), ax: s.w / 2, ay: s.h * 0.47 }
    : { x, y, s: Math.min(s.h / stop.span, s.w / (stop.span * 1.5)), ax: s.w * 0.56, ay: s.h * 0.56 };
}

export const shrinkAt = (hold: number) => ease(clamp(hold / 0.5));

function phoneView(s: Screen): View {
  const crop = phoneCrop(s, PHONE_ASPECT);
  const middle = (APP.mapTop + APP.mapHeight / 2) / APP.height;
  return {
    x: OWNER_MAP.x,
    y: OWNER_MAP.y,
    s: (crop.width / APP.width) * OWNER_MAP.scale,
    ax: s.w / 2,
    ay: (s.h - crop.height) / 2 + crop.height * middle,
  };
}

const PULL_BACK = 0.6;

export function viewAt(m: Moment, s: Screen): View {
  const to = shot(STOPS[m.index]!, s);
  if (STOPS[m.index]!.id === 'owner' && m.hold > 0) {
    const phone = phoneView(s);
    const k = shrinkAt(m.hold);
    return {
      x: phone.x,
      y: phone.y,
      s: Math.exp(lerp(Math.log(to.s), Math.log(phone.s), k)),
      ax: phone.ax,
      ay: lerp(to.ay, phone.ay, k),
    };
  }
  if (m.index === 0 || m.travel >= 1) return to;
  const from = shot(STOPS[m.index - 1]!, s);
  const k = ease(m.travel);
  const metres = Math.hypot(to.x - from.x, to.y - from.y);
  // Rise before setting off and come down after arriving. On a long hop, go high enough to see both places at once.
  const middle = Math.sqrt(from.s * to.s);
  const both = Math.min(s.w, s.h * 1.6) / 1.5 / Math.max(metres, 1);
  const rise = Math.max(PULL_BACK * clamp(metres / 160), Math.log(middle / both));
  const lift = Math.exp(-rise * Math.sin(Math.PI * m.travel) ** 2);
  return {
    x: lerp(from.x, to.x, k),
    y: lerp(from.y, to.y, k),
    s: Math.exp(lerp(Math.log(from.s), Math.log(to.s), k)) * lift,
    ax: lerp(from.ax, to.ax, k),
    ay: lerp(from.ay, to.ay, k),
  };
}

export function clockAt(m: Moment): number {
  const here = STOPS[m.index]!.clock;
  if (m.travel < 1) return lerp(STOPS[m.index - 1]!.clock.at(-1)![1], here[0]![1], ease(m.travel));
  const next = here.findIndex(([hold]) => hold > m.hold);
  if (next < 1) return here.at(-1)![1];
  const [h0, a] = here[next - 1]!;
  const [h1, b] = here[next]!;
  return lerp(a, b, (m.hold - h0) / (h1 - h0));
}

/** Ramesh tries from the road and is refused, walks in, then checks in. Times are parts of the hold. */
export const ARRIVAL = {
  id: 'ramesh',
  from: 66,
  to: 37,
  y: 17,
  refused: [0.08, 0.28],
  arrives: 0.62,
  checkIn: 0.7,
  working: 0.88,
} as const;

export type PhoneStep = 'home' | 'refused' | 'saved' | 'working';

export function arrivalAt(m: Moment): { x: number; walking: boolean; checkedIn: boolean; step: PhoneStep } | null {
  if (STOPS[m.index]!.id !== 'checkin') return null;
  if (m.travel < 0.5) return null;
  const [tries, leaves] = ARRIVAL.refused;
  const k = clamp((m.hold - leaves) / (ARRIVAL.arrives - leaves));
  const { hold } = m;
  return {
    x: lerp(ARRIVAL.from, ARRIVAL.to, k),
    walking: k > 0 && k < 1,
    checkedIn: hold >= ARRIVAL.checkIn,
    step:
      hold >= ARRIVAL.working ? 'working'
      : hold >= ARRIVAL.checkIn ? 'saved'
      : hold >= tries && hold < leaves ? 'refused'
      : 'home',
  };
}
