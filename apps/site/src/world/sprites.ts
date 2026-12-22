import type { Painter, Point } from './iso';

interface Sprite {
  image: HTMLCanvasElement;
  /** Where the image sat, and where the first corner was, when it was drawn. */
  left: number;
  top: number;
  x: number;
  y: number;
  /** The last frame that used it. */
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
const TIME = 5;
/** Pictures may hold this many times the pixels on screen, to keep memory in check. */
const SCREENS = 7;

/**
 * Pictures of buildings, trees and the metro track, kept for as long as the zoom and the light stay the same.
 * Moving the map then only moves the pictures.
 */
export class Sprites {
  private kept = new Map<Solid, Sprite>();
  private key = '';
  private steady = false;
  private spent = 0;
  private count = 0;
  private pixels = 0;

  frame(key: string) {
    this.steady = key === this.key;
    if (!this.steady) for (const b of this.kept.keys()) this.drop(b);
    this.key = key;
    this.spent = 0;
    this.count++;
  }

  /** Things that look the same can share one picture: pass the same solid, and how far this one is from it. */
  draw(p: Painter, b: Solid, paint: () => void, dx = 0, dy = 0) {
    const ratio = p.g.getTransform().a;
    let sprite = this.kept.get(b);
    if (!sprite) {
      if (!this.steady || this.spent > TIME) return paint();
      const start = performance.now();
      sprite = this.make(p, b, paint, ratio, dx, dy);
      this.spent += performance.now() - start;
      if (!sprite) return paint();
      this.kept.set(b, sprite);
    }
    sprite.used = this.count;
    const [x, y] = p.p(b.outline[0]![0] + dx, b.outline[0]![1] + dy);
    const snap = (v: number) => Math.round(v * ratio) / ratio;
    const { image } = sprite;
    p.g.drawImage(image, snap(sprite.left + x - sprite.x), snap(sprite.top + y - sprite.y), image.width / ratio, image.height / ratio);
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
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    this.pixels += width * height;
    const g = image.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    g.lineJoin = 'round';
    p.g = g;
    paint();
    p.g = screen;
    return { image, left, top, x: base[0]![0], y: base[0]![1], used: this.count };
  }
}

/** One screen-sized picture of everything lying on the ground, kept while the camera and the light hold still. */
export class Layer {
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
    const g = image.getContext('2d')!;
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
