import type { Painter, Point } from '@onplot/drawings';

/**
 * Asks for a picture to be painted by the processor. Graphics chips are quick at moving finished
 * pictures but slow at painting thousands of thin lines, which is what goes into these.
 */
export const ON_PROCESSOR: CanvasRenderingContext2DSettings = { willReadFrequently: true };

/** A new canvas, on the page or in a worker, where there is no page. */
const blank = () => (typeof document === 'undefined' ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement('canvas'));

interface Sprite {
  image: HTMLCanvasElement;
  /** Where the image sat, and where the first corner was, when it was drawn. */
  left: number;
  top: number;
  x: number;
  y: number;
  /** The zoom and light it was drawn for. */
  s: number;
  light: string;
  /** The frames when it was drawn, and last used. */
  made: number;
  used: number;
}

/** Something that never moves: its footprint, and its height in metres. */
export interface Solid {
  outline: readonly Point[];
  h: number;
  /** Room for parts that stick out, such as balconies and roof tanks, in metres. */
  pad?: number;
}

/** Making pictures may take this many milliseconds of a frame; the rest wait for the next one. */
const TIME = { resting: 6, moving: 3 };
/** While the camera moves, a picture may be this much off in size, and this many frames behind in colour. */
const STRETCH = { min: 0.6, max: 1.25 };
const BEHIND = 12;
/** Pictures may hold this many times the pixels on screen, to keep memory in check. */
const SCREENS = 7;

/**
 * Pictures of buildings, trees and the metro track, so they are not drawn from scratch on every frame.
 * While the camera flies, the pictures are stretched to fit and a few are renewed each frame.
 * Once it rests, each is drawn again at exactly the right size, so everything ends up sharp.
 */
export class Sprites {
  private kept = new Map<Solid, Sprite>();
  private s = 0;
  private light = '';
  private resting = false;
  private exact = false;
  private spent = 0;
  private count = 0;
  private pixels = 0;

  /** exact: never make do with a stretched or slightly old picture. */
  frame(s: number, light: string, exact: boolean) {
    this.exact = exact;
    this.resting = exact || (s === this.s && light === this.light);
    this.s = s;
    this.light = light;
    this.spent = 0;
    this.count++;
  }

  /** Is this picture good enough for now? */
  private fits(q: Sprite) {
    const k = this.s / q.s;
    if (this.resting) return k === 1 && q.light === this.light;
    return k > STRETCH.min && k < STRETCH.max && (q.light === this.light || this.count - q.made < BEHIND);
  }

  /** Things that look the same can share one picture: pass the same solid, and how far this one is from it. */
  draw(p: Painter, b: Solid, paint: () => void, dx = 0, dy = 0) {
    const ratio = p.g.getTransform().a;
    let sprite = this.kept.get(b);
    if (!sprite || !this.fits(sprite)) {
      if (this.spent < (this.resting ? TIME.resting : TIME.moving)) {
        const start = performance.now();
        if (sprite) this.drop(b);
        sprite = this.make(p, b, paint, ratio, dx, dy);
        if (sprite) this.kept.set(b, sprite);
        this.spent += performance.now() - start;
      } else if (this.exact) return paint();
      if (!sprite) return paint();
    }
    sprite.used = this.count;
    const [x, y] = p.p(b.outline[0]![0] + dx, b.outline[0]![1] + dy);
    const { image } = sprite;
    const k = this.s / sprite.s;
    // Whole pixels keep it sharp, but would make it tremble while the size changes
    const snap = k === 1 ? (v: number) => Math.round(v * ratio) / ratio : (v: number) => v;
    p.g.drawImage(image, snap(x + (sprite.left - sprite.x) * k), snap(y + (sprite.top - sprite.y) * k), (image.width / ratio) * k, (image.height / ratio) * k);
  }

  private drop(b: Solid) {
    const { image } = this.kept.get(b)!;
    this.pixels -= image.width * image.height;
    // Hands the memory back now instead of whenever the browser tidies up
    image.width = image.height = 0;
    this.kept.delete(b);
  }

  private make(p: Painter, b: Solid, paint: () => void, ratio: number, dx: number, dy: number): Sprite | undefined {
    const s = p.v.s;
    const pad = (b.pad ?? 3) * s;
    const base = b.outline.map(([x, y]) => p.p(x + dx, y + dy));
    const xs = base.map((q) => q[0]);
    const ys = base.map((q) => q[1]);
    const left = Math.floor(Math.min(...xs) - pad);
    const top = Math.floor(Math.min(...ys) - b.h * s - 2 * pad);
    const width = Math.ceil((Math.max(...xs) + pad - left) * ratio);
    const height = Math.ceil((Math.max(...ys) + pad - top) * ratio);
    const screen = p.g;
    const room = screen.canvas.width * screen.canvas.height * SCREENS;
    if (this.pixels + width * height > room) {
      for (const [other, q] of this.kept) if (q.used < this.count - 1) this.drop(other);
      if (this.pixels + width * height > room) return undefined;
    }
    const image = blank();
    image.width = width;
    image.height = height;
    this.pixels += width * height;
    const g = image.getContext('2d', ON_PROCESSOR)!;
    g.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    g.lineJoin = 'round';
    p.g = g;
    paint();
    p.g = screen;
    return { image, left, top, x: base[0]![0], y: base[0]![1], s, light: this.light, made: this.count, used: this.count };
  }
}
