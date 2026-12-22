import type { Painter, Point } from './iso';

interface Sprite {
  image: HTMLCanvasElement;
  /** Where the image sat, and where the first corner was, when it was drawn. */
  left: number;
  top: number;
  x: number;
  y: number;
}

/** Something that never moves: its footprint, and its height in metres. */
export interface Solid {
  outline: readonly Point[];
  h: number;
}

/** Drawing a building takes hundreds of strokes, so only a few new pictures are made per frame. */
const PER_FRAME = 14;

/**
 * Pictures of buildings and the metro track, kept for as long as the zoom and the light stay the same.
 * Moving the map then only moves the pictures.
 */
export class Sprites {
  private kept = new Map<Solid, Sprite>();
  private key = '';
  private steady = false;
  private budget = 0;

  frame(key: string) {
    this.steady = key === this.key;
    if (!this.steady) this.kept.clear();
    this.key = key;
    this.budget = PER_FRAME;
  }

  draw(p: Painter, b: Solid, paint: () => void) {
    const [x, y] = p.p(...b.outline[0]!);
    const ratio = p.g.getTransform().a;
    let sprite = this.kept.get(b);
    if (!sprite) {
      if (!this.steady || this.budget <= 0) return paint();
      this.budget--;
      sprite = this.make(p, b, paint, x, y, ratio);
      this.kept.set(b, sprite);
    }
    const snap = (v: number) => Math.round(v * ratio) / ratio;
    const { image } = sprite;
    p.g.drawImage(image, snap(sprite.left + x - sprite.x), snap(sprite.top + y - sprite.y), image.width / ratio, image.height / ratio);
  }

  private make(p: Painter, b: Solid, paint: () => void, x: number, y: number, ratio: number): Sprite {
    const s = p.v.s;
    const base = b.outline.map((q) => p.p(...q));
    const xs = base.map((q) => q[0]);
    const ys = base.map((q) => q[1]);
    // Room for balconies and canopies at the sides, and tanks on the roof
    const left = Math.floor(Math.min(...xs) - 3 * s);
    const top = Math.floor(Math.min(...ys) - (b.h + 6) * s);
    const image = document.createElement('canvas');
    image.width = Math.ceil((Math.max(...xs) + 3 * s - left) * ratio);
    image.height = Math.ceil((Math.max(...ys) + 3 * s - top) * ratio);
    const g = image.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    g.lineJoin = 'round';
    const screen = p.g;
    p.g = g;
    paint();
    p.g = screen;
    return { image, left, top, x, y };
  }
}
