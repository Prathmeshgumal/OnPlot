import { drawBuilding } from './architecture';
import { drawLand, drawPlots, drawRipples, drawShadows, drawStreets, riverInView, drawStreetTree, TREES, type Palette } from './city';
import { drawFigure } from './figure';
import { Bridges, Floor, type Area, type Paint } from './floor';
import { drawHighStreet, drawHighStreetGround } from './highstreet';
import { clamp, lerp, mix, Painter, rgba, type View } from './iso';
import { drawMetro, isUnderMetro } from './metro';
import {
  isWorking,
  placeWorker,
  SITES,
  timeOfDay,
  WORKERS,
  workingCount,
  type SiteKind,
} from './people';
import { BUILDINGS, isHidden } from './pune';
import { drawSite, drawSiteGround, drawSiteRing } from './sites';
import { ARRIVAL, type arrivalAt, type Screen } from './timeline';
import { Sprites } from './sprites';
import { drawTraffic } from './traffic';

const sprites = new Sprites();
const floor = new Floor();
/** For the pictures of coming flights, which have a zoom and light of their own. */
const pictureSprites = new Sprites();
let lastCamera = '';
const bridges = new Bridges();

let river = { key: '', seen: false };

const FONT = '"Public Sans", system-ui, sans-serif';
const OUTSIDE = '#d92d20';
const INSIDE = '#3ee08a';
const REMINDER = 19 * 60;
const REVIEW = '#ffc23d';

type Sky = Omit<Palette, 'park' | 'water'> & { dusk: number };
/** The street map the app shows. */
const PAPER: Palette = { ground: '#f2efe9', road: '#ffffff', roof: '#d9d0c9', left: '#d9d0c9', right: '#d9d0c9', park: '#cdebb0', water: '#aad3df' };
const BOUNDARY = '#e0500f';
const KEYS: [hour: number, sky: Sky][] = [
  [0, { ground: '#111a38', road: '#2b3a68', roof: '#31406f', left: '#202b53', right: '#192345', dusk: 1 }],
  [5, { ground: '#1d2450', road: '#454f88', roof: '#4b5590', left: '#333c70', right: '#2a325f', dusk: 0.8 }],
  [7.9, { ground: '#2c5570', road: '#5a93a6', roof: '#6aa5b3', left: '#417688', right: '#356678', dusk: 0.2 }],
  [11, { ground: '#123f44', road: '#2b6d70', roof: '#2f7a7c', left: '#1c5357', right: '#154347', dusk: 0.3 }],
  [16.8, { ground: '#164048', road: '#336f74', roof: '#37797f', left: '#22545c', right: '#1a444c', dusk: 0.4 }],
  [18.8, { ground: '#2b2252', road: '#5c5089', roof: '#5f5391', left: '#40366c', right: '#33295a', dusk: 0.9 }],
  [21, { ground: '#111a38', road: '#2b3a68', roof: '#31406f', left: '#202b53', right: '#192345', dusk: 1 }],
  [24, { ground: '#111a38', road: '#2b3a68', roof: '#31406f', left: '#202b53', right: '#192345', dusk: 1 }],
];

export function skyAt(minutes: number): Sky {
  if ((globalThis as any).SKY) return (globalThis as any).SKY;
  // Whole minutes are fine enough to look smooth, and let the colours be reused between frames
  const h = Math.floor(timeOfDay(minutes)) / 60;
  let i = 1;
  while (i < KEYS.length - 1 && KEYS[i]![0] < h) i++;
  const [h0, a] = KEYS[i - 1]!;
  const [h1, b] = KEYS[i]!;
  const k = clamp((h - h0) / (h1 - h0));
  return {
    ground: mix(a.ground, b.ground, k),
    road: mix(a.road, b.road, k),
    roof: mix(a.roof, b.roof, k),
    left: mix(a.left, b.left, k),
    right: mix(a.right, b.right, k),
    dusk: lerp(a.dusk, b.dusk, k),
  };
}

export interface Frame {
  view: View;
  screen: Screen;
  /** Seconds. */
  t: number;
  minutes: number;
  selected: string | null;
  hovered: string | null;
  arrival: ReturnType<typeof arrivalAt>;
  /** How dark the side behind the text is, 0 to 1. */
  shade: number;
  siteLabels: boolean;
  /** 0 is the 3D city, 1 is the flat street map in the app. */
  flat: number;
  /** The part of the screen that shows, once the map shrinks onto the phone. */
  crop: Area;
  /**
   * live: everything, as it is now. picture: only what stands still, for showing later in a flight.
   * flight: only what moves, on top of such a picture.
   */
  mode: 'live' | 'picture' | 'flight';
}

export type Hit =
  | { kind: 'worker'; id: string; x: number; y: number; r: number }
  | { kind: 'site'; id: SiteKind; x: number; y: number; w: number; h: number };

/** Tells whether a thing at a place, reaching so many metres down and up from it, shows in an area. */
function seen(p: Painter, crop: Area) {
  return (x: number, y: number, below: number, above: number) => {
    const { s } = p.v;
    p.at(0, 0);
    const [px, py] = p.p(x, y);
    return (
      px > crop.x - below * 1.3 * s &&
      px < crop.x + crop.w + below * 1.3 * s &&
      py > crop.y - below * s &&
      py < crop.y + crop.h + above * s
    );
  };
}

/** Draws one frame and returns what can be clicked, front-most last. */
export function drawFrame(p: Painter, f: Frame): Hit[] {
  const { g } = p;
  const { view, screen, t, minutes, flat } = f;
  const { w, h } = screen;
  const s = view.s;
  const sky = skyAt(minutes);
  const paint: Palette = {
    ground: mix(sky.ground, PAPER.ground, flat),
    road: mix(sky.road, PAPER.road, flat),
    roof: mix(sky.roof, PAPER.roof, flat),
    left: mix(sky.left, PAPER.left, flat),
    right: mix(sky.right, PAPER.right, flat),
    park: mix(mix(sky.left, '#4c8a5c', 0.34), PAPER.park, flat),
    water: mix(mix(sky.road, '#3f8fb5', 0.5), PAPER.water, flat),
  };
  const light = mix(sky.left, '#ffd58a', clamp(0.55 + sky.dusk));
  const hits: Hit[] = [];
  const queue: { depth: number; draw: () => void }[] = [];
  const labels: (() => void)[] = [];
  p.v = view;
  p.at(0, 0);
  g.lineJoin = 'round';
  const { crop } = f;
  const live = f.mode === 'live';
  const visible = seen(p, crop);
  const shown = SITES.filter((site) => visible(site.x, site.y, 70, 90));
  const light0 = `${paint.ground} ${paint.road} ${paint.roof} ${paint.left} ${light} ${sky.dusk} ${flat}`;
  const camera = `${view.x} ${view.y} ${s} ${view.ax} ${view.ay} ${g.canvas.width} ${g.canvas.height} ${crop.x} ${crop.y}`;
  if (live && river.key !== camera) river = { key: camera, seen: riverInView(p, w, h) };
  const ripples = !flat && (f.mode === 'picture' || river.seen);

  const paintLand = (q: Painter, area: Area) => {
    q.g.fillStyle = paint.ground;
    q.g.fillRect(area.x, area.y, area.w, area.h);
    drawLand(q, paint);
  };
  /** The land is left out when the river needs its ripples drawn between it and the bridges. */
  const paintGround =
    (withLand: boolean): Paint =>
    (q, from, area) => {
      q.v = from;
      q.at(0, 0);
      q.g.lineJoin = 'round';
      if (withLand) paintLand(q, area);
      const reaches = (x: number, y: number, reach: number) => {
        q.at(0, 0);
        const [px, py] = q.p(x, y);
        const [a, b] = [reach * 1.3 * from.s, reach * from.s];
        return px > area.x - a && px < area.x + area.w + a && py > area.y - b && py < area.y + area.h + b;
      };
      drawStreets(q, paint, flat, reaches);
      drawPlots(q, mix(paint.ground, paint.road, 0.42), 1 - flat, reaches);
      drawShadows(q, 0.2 * (1 - flat), reaches);
      if (!flat) drawHighStreetGround(q, paint);
      for (const site of SITES) {
        if (!reaches(site.x, site.y, 90)) continue;
        q.at(site.x, site.y);
        if (flat < 1) {
          q.g.globalAlpha = 1 - flat;
          drawSiteGround(q, site.r, sky.dusk);
        }
        if (flat > 0) {
          q.g.globalAlpha = flat;
          q.disk(0, 0, site.r);
          q.g.fillStyle = rgba(BOUNDARY, 0.14);
          q.g.fill();
          q.g.strokeStyle = BOUNDARY;
          q.g.lineWidth = 3;
          q.g.stroke();
        }
        q.g.globalAlpha = 1;
      }
      q.at(0, 0);
    };
  const near = BUILDINGS.filter((b) => visible(b.x, b.y, 34, 34 + b.h));

  if (f.mode === 'picture') {
    paintGround(true)(p, view, crop);
    if (ripples) drawRipples(p, t);
  } else if (f.mode === 'flight') {
    // The picture already shows the ground
  } else if (flat) paintGround(true)(p, view, crop);
  else if (ripples && camera === lastCamera) {
    paintLand(p, { x: 0, y: 0, w, h });
    drawRipples(p, t);
    bridges.draw(p, `${camera} ${light0}`, () => paintGround(false)(p, view, { x: 0, y: 0, w, h }));
  } else {
    floor.draw(p, view, w, h, `${camera} ${light0}`, paintGround(true));
    if (ripples) drawRipples(p, t);
  }
  p.v = view;
  const still = f.mode !== 'flight';
  if (flat < 1 && still)
    for (const site of shown) {
      p.at(site.x, site.y);
      g.globalAlpha = 1 - flat;
      drawSiteRing(p, site.r, t);
      g.globalAlpha = 1;
    }

  const place = (x: number, y: number, draw: () => void, reach = 12) => {
    if (visible(x, y, reach, reach))
      queue.push({
        depth: x + y,
        draw: () => {
          p.at(0, 0);
          draw();
        },
      });
  };
  const pictures = f.mode === 'picture' ? pictureSprites : sprites;
  if (still) pictures.frame(s, `${light0} ${g.getTransform().a}`, f.mode === 'picture');
  const look = { c: paint, lit: light, tint: 0.4 + sky.dusk * 0.2 };
  if (still) for (const b of near)
    queue.push({
      depth: b.x + b.y,
      draw: () => {
        p.at(0, 0);
        const paintIt = () => drawBuilding(p, b, look, flat);
        if (flat) paintIt();
        else pictures.draw(p, b, paintIt);
      },
    });
  if (!flat) {
    if (still) {
      if (s > 0.55) for (const tree of TREES) place(tree.x, tree.y, () => drawStreetTree(p, pictures, tree, paint), 9);
      drawHighStreet(p, pictures, place, t, paint);
      drawMetro(p, pictures, place, t, paint, sky.dusk, light, live ? 'all' : 'still');
      if (live && s > 0.55) drawTraffic(p, place, t, paint, light, (x, y) => visible(x, y, 12, 12));
    } else {
      // Drawn over a finished picture, so leave out whatever is behind a building
      drawMetro(p, pictures, (x, y, draw, reach) => !isHidden(x, y, 11) && place(x, y, draw, reach), t, paint, sky.dusk, light, 'moving');
      if (s > 0.55) drawTraffic(p, place, t, paint, light, (x, y) => visible(x, y, 12, 12) && !isUnderMetro(x, y) && !isHidden(x, y));
    }
  }

  const solid = flat < 1 && still ? shown : [];
  for (const site of solid) {
    drawSite(
      site.id,
      p,
      (x, y, draw, bump = 0) =>
        queue.push({
          depth: site.x + site.y + x + y + bump,
          draw: () => {
            p.at(site.x, site.y);
            g.globalAlpha = 1 - flat;
            draw();
            g.globalAlpha = 1;
          },
        }),
      t,
    );
  }

  for (const worker of WORKERS) {
    const site = solid.find((q) => q.id === worker.site);
    if (!site) continue;
    const arriving = f.arrival && worker.id === ARRIVAL.id ? f.arrival : null;
    if (!arriving && !isWorking(worker, minutes)) continue;
    const place = arriving
      ? { x: arriving.x, y: ARRIVAL.y, z: 0, job: arriving.walking ? ('walk' as const) : ('phone' as const), face: -1 as const }
      : placeWorker(worker, t);
    // Whoever is still here after the 7 PM reminder is looking at their phone
    if (!arriving && timeOfDay(minutes) >= REMINDER) place.job = 'phone';
    const outside = Math.hypot(place.x, place.y) > site.r;
    const onIt = place.z !== 0;
    // People standing on a slab or scaffold must be drawn after the building they stand on.
    const bump = place.z > 0 ? 30 : place.z < 0 ? -8 : 0;
    const active = f.selected === worker.id || f.hovered === worker.id;
    const u = clamp(s * 0.86, 1.9, 40);
    queue.push({
      depth: site.x + site.y + place.x + place.y + bump,
      draw: () => {
        p.at(site.x, site.y);
        g.globalAlpha = 1 - flat;
        const [px, py] = p.p(place.x, place.y, place.z);
        const tone = outside ? OUTSIDE : arriving && !arriving.checkedIn ? '#ffffff' : worker.fakeGps ? REVIEW : INSIDE;
        g.fillStyle = 'rgba(20,16,30,.28)';
        g.beginPath();
        g.ellipse(px, py, u * 2, u * 1.1, 0, 0, Math.PI * 2);
        g.fill();
        if (!onIt || active) {
          const beat = (t * 0.6 + worker.in * 0.13) % 1;
          g.strokeStyle = rgba(tone, active ? 1 : 1 - beat);
          g.lineWidth = active ? 3 : 2;
          const R = u * (active ? 3.4 : 2 + beat * 3);
          g.beginPath();
          g.ellipse(px, py, R, R * 0.577, 0, 0, Math.PI * 2);
          g.stroke();
        }
        drawFigure(g, px, py, u, { job: place.job, face: place.face, t: t + worker.in * 0.77, hat: worker.hat, vest: worker.vest, skin: worker.skin });
        g.globalAlpha = 1;
        if (live) hits.push({ kind: 'worker', id: worker.id, x: px, y: py - u * 4.5, r: Math.max(16, u * 5.2) });
      },
    });
    if (live && f.hovered === worker.id && f.selected !== worker.id)
      labels.push(() => {
        p.at(site.x, site.y);
        const [px, py] = p.p(place.x, place.y, place.z);
        label(g, worker.name, px, py - u * 11.5, 14, w);
      });
  }

  queue.sort((a, b) => a.depth - b.depth);
  for (const q of queue) q.draw();
  if (f.mode === 'picture') return hits;
  lastCamera = camera;
  p.v = view;
  p.at(0, 0);

  if (f.shade > 0) {
    // On a short phone the words reach higher up
    const top = h < 700 ? 0.12 : 0.36;
    const fill = screen.mobile
      ? g.createLinearGradient(0, h, 0, h * top)
      : g.createRadialGradient(w * 0.08, h * 0.88, 0, w * 0.08, h * 0.88, w * 0.52);
    fill.addColorStop(0, rgba(sky.ground, 0.96 * f.shade));
    fill.addColorStop(0.5, rgba(sky.ground, 0.78 * f.shade));
    fill.addColorStop(1, rgba(sky.ground, 0));
    g.fillStyle = fill;
    // Only where it can be seen
    if (screen.mobile) g.fillRect(0, h * top, w, h * (1 - top));
    else g.fillRect(0, 0, w * 0.6, h);
  }

  if (f.siteLabels && s * 100 < Math.min(w, h) * 0.75) {
    for (const site of shown) {
      p.at(site.x, site.y);
      const tall = { tower: 62, pour: 36, scaffold: 60, dig: 26, houses: 24 }[site.id];
      const [px, py] = p.p(0, 0, tall);
      // Keep clear of the words: low on a phone, on the left of a bigger screen
      if (f.shade > 0.3 && (screen.mobile ? py > h * (h < 700 ? 0.28 : 0.58) : px < w * 0.42)) continue;
      const size = screen.mobile ? 12.5 : 14.5;
      const box = label(g, `${site.place}: ${workingCount(site.id, minutes)} working`, px, py, size);
      hits.push({ kind: 'site', id: site.id, ...box });
    }
  }
  for (const draw of labels) draw();
  return hits;
}

function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, within?: number) {
  g.font = `600 ${size}px ${FONT}`;
  const w = g.measureText(text).width + size * 1.5;
  const h = size * 2;
  const cx = within ? clamp(x, w / 2 + 6, within - w / 2 - 6) : x;
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(cx - w / 2, y - h / 2, w, h, size * 0.5);
  g.fill();
  g.fillStyle = '#0d3b40';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, cx, y + size * 0.06);
  return { x: cx, y, w, h };
}
