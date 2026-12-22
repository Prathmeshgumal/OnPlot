/** The fixed camera angle used by the whole map, plus the drawing helpers built on it. */
export type Point = [number, number];
export type Point3 = [number, number, number];
export type Shades = readonly [top: string, left: string, right: string];

/** World point (x, y) is shown at screen point (ax, ay), at s pixels per metre. */
export interface View {
  x: number;
  y: number;
  s: number;
  ax: number;
  ay: number;
}

const COS = 0.866;
const SIN = 0.5;

export function project(v: View, x: number, y: number, z = 0): Point {
  const dx = x - v.x;
  const dy = y - v.y;
  return [v.ax + (dx - dy) * COS * v.s, v.ay + (dx + dy) * SIN * v.s - z * v.s];
}

/** The ground point under a screen point. */
export function unproject(v: View, px: number, py: number): Point {
  const a = (px - v.ax) / (COS * v.s);
  const b = (py - v.ay) / (SIN * v.s);
  return [v.x + (a + b) / 2, v.y + (b - a) / 2];
}

export const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);

const channel = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);

export function mix(a: string, b: string, k: number): string {
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(lerp(channel(a, i), channel(b, i), k))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

export const rgba = (c: string, a: number) =>
  `rgba(${channel(c, 0)},${channel(c, 1)},${channel(c, 2)},${a})`;

/** Repeatable random numbers, so the city is the same on every visit. */
export function random(seed: number) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

export class Painter {
  private ox = 0;
  private oy = 0;
  v: View = { x: 0, y: 0, s: 1, ax: 0, ay: 0 };

  constructor(readonly g: CanvasRenderingContext2D) {}

  /** Following calls use coordinates relative to this world point. */
  at(x: number, y: number) {
    this.ox = x;
    this.oy = y;
  }

  p(x: number, y: number, z = 0): Point {
    return project(this.v, x + this.ox, y + this.oy, z);
  }

  private trace(points: readonly Point3[]) {
    this.g.beginPath();
    for (const q of points) this.g.lineTo(...this.p(...q));
  }

  poly(points: readonly Point3[], fill: string) {
    this.trace(points);
    this.g.closePath();
    this.g.fillStyle = fill;
    this.g.fill();
  }

  clip(points: readonly Point3[], draw: () => void) {
    this.g.save();
    this.trace(points);
    this.g.clip();
    draw();
    this.g.restore();
  }

  /** width is in metres. */
  line(points: readonly Point3[], color: string, width: number) {
    this.trace(points);
    this.g.strokeStyle = color;
    this.g.lineWidth = Math.max(0.6, width * this.v.s);
    this.g.stroke();
  }

  box(x: number, y: number, w: number, d: number, z: number, h: number, c: Shades) {
    const X = x + w;
    const Y = y + d;
    const Z = z + h;
    this.poly([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], c[1]);
    this.poly([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], c[2]);
    this.poly([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], c[0]);
  }

  disk(x: number, y: number, r: number, z = 0) {
    const [px, py] = this.p(x, y, z);
    this.g.beginPath();
    this.g.ellipse(px, py, r * 1.225 * this.v.s, r * 0.707 * this.v.s, 0, 0, Math.PI * 2);
  }

  pile(x: number, y: number, r: number, h: number, light: string, dark: string) {
    const { g } = this;
    const [px, py] = this.p(x, y);
    const [, top] = this.p(x, y, h);
    const rx = r * 1.225 * this.v.s;
    const ry = r * 0.707 * this.v.s;
    const cone = (from: number, color: string) => {
      g.beginPath();
      g.moveTo(px, top);
      g.lineTo(px + Math.cos(from) * rx, py + Math.sin(from) * ry);
      g.ellipse(px, py, rx, ry, 0, from, Math.PI, false);
      g.closePath();
      g.fillStyle = color;
      g.fill();
    };
    cone(0, dark);
    cone(Math.PI * 0.42, light);
  }

  glow(r: number, color: string, alpha: number) {
    const { g } = this;
    const R = r * 1.225 * this.v.s;
    g.save();
    g.translate(...this.p(0, 0));
    g.scale(1, 0.577);
    const fill = g.createRadialGradient(0, 0, 0, 0, 0, R);
    fill.addColorStop(0, rgba(color, alpha));
    fill.addColorStop(0.6, rgba(color, alpha * 0.7));
    fill.addColorStop(1, rgba(color, 0));
    g.fillStyle = fill;
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
