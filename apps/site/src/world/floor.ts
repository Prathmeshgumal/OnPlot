import { clamp, Painter, project, type View } from '@onplot/drawings';
import { ON_PROCESSOR } from './sprites';

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Paints a scene as seen from a view, but only inside an area of the screen. */
export type Paint = (p: Painter, view: View, area: Area) => void;

interface Picture {
  image: HTMLCanvasElement;
  p: Painter;
  view: View;
  w: number;
  h: number;
  paint: Paint;
  /** Strips finished so far. */
  strips: number;
}

/** How much more than the screen a moving picture shows, so the camera can travel before it runs out. */
const EXTRA = 1.6;
const STRIPS = 8;
/** Zoomed in further than this there is so little in view that painting it directly is cheap. */
const CLOSE = 8;
/** Frames to blend from one picture to the next, so changing daylight does not show as steps. */
const FADE = 6;

/**
 * Shows a scene while the camera moves. The angle of the map never changes, so moving only slides and
 * stretches what is on screen: a picture larger than the screen is stretched to fit exactly, while
 * the next one is painted a strip per frame, aimed at where the camera is going.
 */
class Flight {
  private last: View | undefined;
  private now: Picture | undefined;
  private next: Picture | undefined;
  private before: Picture | undefined;
  private fade = 1;
  private spare: Picture[] = [];

  /** Returns false when it has nothing that covers the screen yet, so the scene must be painted directly. */
  step(p: Painter, view: View, w: number, h: number, paint: Paint): boolean {
    const { now, before } = this;
    const covered = now !== undefined && this.covers(now, view, w, h);
    if (covered) {
      if (this.fade < 1 && before && this.covers(before, view, w, h)) {
        this.show(p, before, view);
        p.g.globalAlpha = this.fade;
      }
      this.show(p, now, view);
      p.g.globalAlpha = 1;
    }
    this.fade = Math.min(1, this.fade + 1 / FADE);
    this.build(p, this.last ?? view, view, w, h, paint);
    this.last = view;
    return covered;
  }

  stop() {
    for (const q of [this.now, this.next, this.before]) if (q) this.spare.push(q);
    this.now = this.next = this.before = this.last = undefined;
    this.spare.length = Math.min(this.spare.length, 3);
    this.fade = 1;
  }

  /** Where a picture's corner lands on the screen, and how much it is stretched. */
  private place(q: Picture, view: View) {
    const k = view.s / q.view.s;
    const [x, y] = project(view, q.view.x, q.view.y);
    return { x: x - q.view.ax * k, y: y - q.view.ay * k, k };
  }

  private covers(q: Picture, view: View, w: number, h: number) {
    const { x, y, k } = this.place(q, view);
    return k < 1.5 && x <= 0 && y <= 0 && x + q.w * k >= w && y + q.h * k >= h;
  }

  private show(p: Painter, q: Picture, view: View) {
    const { x, y, k } = this.place(q, view);
    // Unstretched, line it up with the screen's own dots to keep it sharp
    const ratio = p.g.getTransform().a;
    const snap = (v: number) => (k === 1 ? Math.round(v * ratio) / ratio : v);
    p.g.drawImage(q.image, snap(x), snap(y), q.w * k, q.h * k);
  }

  private build(p: Painter, last: View, view: View, w: number, h: number, paint: Paint) {
    if (!this.next) {
      // Aim at where the camera will be by the time the picture is ready
      const ahead = STRIPS + 4;
      const s = view.s * clamp((view.s / last.s) ** ahead, 0.6, 1.4);
      const [W, H] = [Math.ceil(w * EXTRA), Math.ceil(h * EXTRA)];
      const ratio = p.g.getTransform().a;
      const spare = this.spare.pop();
      const image = spare?.image ?? document.createElement('canvas');
      if (image.width !== Math.ceil(W * ratio) || image.height !== Math.ceil(H * ratio)) {
        image.width = Math.ceil(W * ratio);
        image.height = Math.ceil(H * ratio);
      }
      const g = image.getContext('2d', { alpha: false, ...ON_PROCESSOR })!;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      const target = {
        x: view.x + (view.x - last.x) * ahead,
        y: view.y + (view.y - last.y) * ahead,
        s,
        ax: view.ax + (W - w) / 2,
        ay: view.ay + (H - h) / 2,
      };
      this.next = { image, p: new Painter(g), view: target, w: W, h: H, paint, strips: 0 };
    }
    const q = this.next;
    const strip = q.h / STRIPS;
    const area = { x: 0, y: q.strips * strip, w: q.w, h: strip };
    const { g } = q.p;
    g.save();
    g.beginPath();
    g.rect(area.x, area.y, area.w, area.h);
    g.clip();
    q.paint(q.p, q.view, area);
    g.restore();
    if (++q.strips < STRIPS) return;
    if (this.before) this.spare.push(this.before);
    this.before = this.now;
    this.now = q;
    this.next = undefined;
    this.fade = 1 / FADE;
  }
}

/** Everything lying on the ground: one exact picture at rest, and the pictures above when moving. */
export class Floor {
  private image: HTMLCanvasElement | undefined;
  private painted = '';
  private key = '';
  private flight = new Flight();

  draw(p: Painter, view: View, w: number, h: number, key: string, paint: Paint) {
    const all = { x: 0, y: 0, w, h };
    const resting = key === this.key;
    this.key = key;
    if (resting) {
      this.flight.stop();
      this.still(p, view, all, key, paint);
    } else if (view.s > CLOSE) {
      this.flight.stop();
      paint(p, view, all);
    } else if (!this.flight.step(p, view, w, h, paint)) paint(p, view, all);
  }

  private still(p: Painter, view: View, all: Area, key: string, paint: Paint) {
    const screen = p.g;
    const { width, height } = screen.canvas;
    this.image ??= document.createElement('canvas');
    const { image } = this;
    if (this.painted !== key) {
      image.width = width;
      image.height = height;
      const g = image.getContext('2d', { alpha: false, ...ON_PROCESSOR })!;
      g.setTransform(screen.getTransform());
      paint(new Painter(g), view, all);
      this.painted = key;
    }
    screen.save();
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.drawImage(image, 0, 0);
    screen.restore();
  }
}

/** Streets on their own, see-through where there are none, so the river can move beneath its bridges. */
export class Bridges {
  private image: HTMLCanvasElement | undefined;
  private key = '';
  private ready = false;

  draw(p: Painter, key: string, paint: () => void) {
    if (key !== this.key) {
      this.key = key;
      this.ready = false;
      return paint();
    }
    const screen = p.g;
    const { width, height } = screen.canvas;
    this.image ??= document.createElement('canvas');
    const { image } = this;
    const g = image.getContext('2d', ON_PROCESSOR)!;
    if (!this.ready) {
      image.width = width;
      image.height = height;
      g.setTransform(screen.getTransform());
      g.lineJoin = 'round';
      p.g = g;
      paint();
      p.g = screen;
      this.ready = true;
    }
    screen.save();
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.drawImage(image, 0, 0);
    screen.restore();
  }
}
