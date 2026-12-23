import type { Area } from './floor';
import { clamp, type Painter, type View } from '@onplot/drawings';
import { drawFrame, skyAt } from './renderer';
import { arrivalAt, clockAt, PHONE_ASPECT, phoneCrop, shrinkAt, STOPS, viewAt, type Moment, type Screen } from './timeline';

/** The point in the last scene where the map has become the flat one on the owner's phone. */
export const FOLDED = 0.4;

/** Flights are numbered by the scene they lead to. One more number stands for the zoom onto the phone. */
const flightAt = (leg: number, k: number): Moment =>
  leg < STOPS.length ? { index: leg, travel: k, hold: 0 } : { index: STOPS.length - 1, travel: 1, hold: k * FOLDED };

export function flightOf({ index, travel, hold }: Moment): { leg: number; k: number } | undefined {
  if (travel < 1) return { leg: index, k: travel };
  if (index === STOPS.length - 1 && hold > 0 && hold < FOLDED) return { leg: STOPS.length, k: hold / FOLDED };
  return undefined;
}

/** How far the map has shrunk onto the phone, how flat it is, and which part of the screen still shows. */
export function fold(m: Moment, screen: Screen) {
  const shrink = STOPS[m.index]!.id === 'owner' ? shrinkAt(m.hold) : 0;
  const size = phoneCrop(screen, PHONE_ASPECT);
  const x = ((screen.w - size.width) / 2) * shrink;
  const y = ((screen.h - size.height) / 2) * shrink;
  return { shrink, flat: clamp((shrink - 0.5) / 0.4), crop: { x, y, w: screen.w - 2 * x, h: screen.h - 2 * y } };
}

/** What one point of a flight looks like. */
export interface Look {
  view: View;
  /** The part of the screen that shows. */
  area: Area;
  /** 0 for the 3D city, 1 for the flat street map. */
  flat: number;
  /** The colours of the sky, to tell how fast the light changes. */
  light: readonly number[];
}

export function lookAt(leg: number, k: number, screen: Screen): Look {
  const m = flightAt(leg, k);
  const { flat, crop } = fold(m, screen);
  const { ground, roof } = skyAt(clockAt(m));
  const light = [ground, roof].flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  return { view: viewAt(m, screen), area: crop, flat, light };
}

/** A picture to paint: one point of a flight, seen from a given view. */
export interface Order {
  leg: number;
  k: number;
  view: View;
  screen: Screen;
  t: number;
}

export function paintPicture(p: Painter, { leg, k, view, screen, t }: Order, area: Area) {
  const m = flightAt(leg, k);
  drawFrame(p, {
    view,
    screen,
    t,
    minutes: clockAt(m),
    selected: null,
    hovered: null,
    arrival: arrivalAt(m),
    shade: 0,
    siteLabels: false,
    flat: fold(m, screen).flat,
    crop: area,
    mode: 'picture',
  });
}
