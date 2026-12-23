import { lookAt, paintPicture, type Look } from './flights';
import { clamp, Painter, project, type View } from '@onplot/drawings';
import type { Job } from './pictures.worker';
import { ON_PROCESSOR } from './sprites';
import type { Screen } from './timeline';

interface Picture {
  /** The stretch of the flight it covers, 0 to 1. */
  from: number;
  to: number;
  at: number;
  view: View;
  w: number;
  h: number;
  image?: HTMLCanvasElement | ImageBitmap;
  p?: Painter;
  /** How far down it has been painted. */
  painted: number;
}

const STEPS = 160;
/** One picture may be stretched this much, cover this many screens, be this far off in colour, and this far off in
 * how much the buildings have sunk into the flat map. */
const ZOOM = 1.45;
const SCREENS = 2.4;
const COLOR = 9;
const SINK = 0.1;
/** Pictures of one flight may hold this many dots altogether, to keep memory in check. */
const DOTS = 20e6;
const STRIP = 140;
/** Zoomed in further than this there is so little in view that drawing it live is cheap. */
export const CLOSE = 8;

/**
 * The flights between scenes are scripted, so what they will show is known beforehand. While the
 * visitor reads, the pictures for the flights on either side are painted a little at a time.
 * The angle of the map never changes, so stretching a picture to fit is exact.
 */
export class Journey {
  private legs = new Map<number, Picture[]>();

  private worker: Worker | undefined;
  /** What the worker is painting now. */
  private busy: { id: number; picture: Picture } | undefined;
  private count = 0;
  private stops: readonly number[] = [];
  /** Where the visitor is along a flight, and whether they are going back. */
  private at: { leg: number; k: number; back: boolean } | undefined;

  constructor(
    private screen: Screen,
    /** The sharpness of the screen, in dots per pixel. */
    private ratio: number,
    private time: () => number,
  ) {}

  /** Older browsers cannot paint in a worker; the page then does it itself in spare moments. */
  private hire() {
    if (this.worker || typeof OffscreenCanvas === 'undefined' || this.count < 0) return;
    try {
      this.worker = new Worker(new URL('./pictures.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      this.count = -1;
      return;
    }
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; image: ImageBitmap }>) => {
      const { busy } = this;
      this.busy = undefined;
      const wanted = busy?.id === data.id && [...this.legs.values()].some((leg) => leg.includes(busy.picture));
      if (wanted) {
        busy.picture.image = data.image;
        busy.picture.painted = busy.picture.h;
      } else data.image.close();
      this.send();
    };
    this.worker.onerror = () => {
      this.worker?.terminate();
      this.worker = this.busy = undefined;
      this.count = -1;
    };
  }

  /** Paints the pictures of these flights, the first ones first. Without a worker it stops after some milliseconds. */
  prepare(stops: readonly number[], ms: number) {
    for (const [leg, pictures] of this.legs)
      if (!stops.includes(leg)) {
        pictures.forEach(release);
        this.legs.delete(leg);
      }
    for (const leg of stops) if (!this.legs.has(leg)) this.legs.set(leg, this.plan(leg));
    this.stops = stops;
    this.hire();
    if (this.worker) return this.send();
    const end = performance.now() + ms;
    for (let job = this.pick(); job && performance.now() < end; job = this.pick()) this.strip(job.leg, job.picture);
  }

  /** The next picture to paint. In the middle of a flight, start with what is just ahead. */
  private pick() {
    for (const leg of this.stops) {
      const left = (this.legs.get(leg) ?? []).filter((q) => q.painted < q.h);
      const { at } = this;
      if (at?.leg === leg) {
        const gap = (q: Picture) => (at.back ? at.k - q.at : q.at - at.k);
        left.sort((a, b) => (gap(a) < 0.04 ? 9 : gap(a)) - (gap(b) < 0.04 ? 9 : gap(b)));
      }
      if (left[0]) return { leg, picture: left[0] };
    }
    return undefined;
  }

  private send() {
    if (this.busy || !this.worker) return;
    const next = this.pick();
    if (!next) return;
    const { leg, picture: q } = next;
    const id = ++this.count;
    this.busy = { id, picture: q };
    const job: Job = { id, ...this.order(leg, q), w: q.w, h: q.h, ratio: this.density(leg) };
    this.worker.postMessage(job);
  }

  /** Shows the flight at this moment, if its pictures are ready. */
  show(p: Painter, leg: number, k: number, view: View): boolean {
    this.at = { leg, k, back: this.at?.leg === leg ? k < this.at.k || (k === this.at.k && this.at.back) : k > 0.5 };
    const near = (this.legs.get(leg) ?? []).filter((q) => k >= q.from && k <= q.to);
    if (!near.length || near.some((q) => q.painted < q.h)) return false;
    near.forEach((q, i) => {
      const before = near[i - 1];
      // Where two overlap, blend from one to the next
      p.g.globalAlpha = before ? clamp((k - q.from) / (before.to - q.from)) : 1;
      const size = view.s / q.view.s;
      const [x, y] = project(view, q.view.x, q.view.y);
      p.g.drawImage(q.image!, x - q.view.ax * size, y - q.view.ay * size, q.w * size, q.h * size);
    });
    p.g.globalAlpha = 1;
    return true;
  }

  clear() {
    this.worker?.terminate();
    this.worker = this.busy = undefined;
    for (const pictures of this.legs.values()) pictures.forEach(release);
    this.legs.clear();
  }

  private order(leg: number, q: Picture) {
    return { leg, k: q.at, view: q.view, screen: this.screen, t: this.time() };
  }

  private strip(leg: number, q: Picture) {
    const ratio = this.density(leg);
    if (!q.p) {
      const image = document.createElement('canvas');
      image.width = Math.ceil(q.w * ratio);
      image.height = Math.ceil(q.h * ratio);
      q.image = image;
      const g = image.getContext('2d', { alpha: false, ...ON_PROCESSOR })!;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      q.p = new Painter(g);
    }
    // Whole dots, or a faint line would show between strips
    const area = { x: 0, y: q.painted, w: q.w, h: Math.min(Math.round(STRIP * ratio) / ratio, q.h - q.painted) };
    const { g } = q.p;
    g.save();
    g.beginPath();
    g.rect(area.x, area.y, area.w, area.h);
    g.clip();
    paintPicture(q.p, this.order(leg, q), area);
    g.restore();
    q.painted += area.h;
  }

  private density(leg: number) {
    const total = this.legs.get(leg)!.reduce((sum, q) => sum + q.w * q.h, 0);
    return Math.min(this.ratio, 1.5, Math.sqrt(DOTS / total));
  }

  /** Cuts a flight into stretches that one picture each can cover. */
  private plan(leg: number): Picture[] {
    const { w: width, h: height } = this.screen;
    const looks = Array.from({ length: STEPS + 1 }, (_, i) => lookAt(leg, i / STEPS, this.screen));
    const pictures: Picture[] = [];
    let i = 0;
    while (i < STEPS) {
      if (looks[i]!.view.s > CLOSE) {
        i++;
        continue;
      }
      let best: { view: View; w: number; h: number } | undefined;
      let j = i + 1;
      for (; j <= STEPS && looks[j]!.view.s <= CLOSE; j++) {
        const fit = frameAll(looks.slice(i, j + 1));
        const shift = Math.max(...looks[i]!.light.map((c, n) => Math.abs(c - looks[j]!.light[n]!)));
        if (best && (fit.zoom > ZOOM || fit.w * fit.h > SCREENS * width * height || shift > COLOR || looks[j]!.flat - looks[i]!.flat > SINK)) break;
        best = fit;
      }
      const last = j - 1;
      if (best && last > i) pictures.push({ from: i / STEPS, to: last / STEPS, at: (i + last) / 2 / STEPS, ...best, painted: 0 });
      if (last >= STEPS || looks[last + 1]!.view.s > CLOSE) i = last + 1;
      // Begin the next one early, for a blend between the two
      else i = Math.max(i + 1, last - Math.floor((last - i) * 0.22));
    }
    return pictures;
  }
}

const release = (q: Picture) => {
  if (q.image instanceof ImageBitmap) q.image.close();
  else if (q.image) q.image.width = q.image.height = 0;
};

/** The smallest picture that shows everything these views show. */
function frameAll(looks: readonly Look[]) {
  const zooms = looks.map((q) => q.view.s);
  const [low, high] = [Math.min(...zooms), Math.max(...zooms)];
  const base = { ...looks[0]!.view, s: Math.sqrt(low * high), ax: 0, ay: 0 };
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { view: v, area } of looks) {
    const k = base.s / v.s;
    const [x, y] = project(base, v.x, v.y);
    x0 = Math.min(x0, x + (area.x - v.ax) * k);
    y0 = Math.min(y0, y + (area.y - v.ay) * k);
    x1 = Math.max(x1, x + (area.x + area.w - v.ax) * k);
    y1 = Math.max(y1, y + (area.y + area.h - v.ay) * k);
  }
  // A little spare all round against rounding
  return { view: { ...base, ax: 2 - x0, ay: 2 - y0 }, w: Math.ceil(x1 - x0) + 4, h: Math.ceil(y1 - y0) + 4, zoom: high / low };
}
