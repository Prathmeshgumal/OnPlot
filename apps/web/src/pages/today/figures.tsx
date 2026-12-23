import { drawFigure } from '@onplot/drawings';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { type CrewMember, lookOf } from './crew';

/** Gives a canvas its size on screen, sharp on high-density displays, and returns its pen. */
export function fitCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const g = canvas.getContext('2d');
  g?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return g;
}

export const wantsLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BADGE = 40;

/** A person's little worker, head and shoulders, for lists. */
export function WorkerBadge({ employeeId, faded = false }: { employeeId: string; faded?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = fitCanvas(ref.current!, BADGE, BADGE);
    if (g) drawFigure(g, BADGE * 0.48, BADGE * 1.6, BADGE * 0.153, { ...lookOf(employeeId), job: 'phone', face: 1, t: 1 });
  }, [employeeId]);
  return <canvas ref={ref} aria-hidden className={cn('bg-success-soft shrink-0 rounded-full', faded && 'opacity-45 grayscale')} style={{ width: BADGE, height: BADGE }} />;
}

const ROW_H = 60;
const GAP = 42;
const UNIT = 4.9;
/** Enough for these small movements, and light on the laptop. */
const FRAME_MS = 1000 / 15;

/** Everyone at a site standing in a line: working people busy, the rest as grey shapes. */
export function CrewLine({ members }: { members: CrewMember[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const style = getComputedStyle(canvas);
    let g: CanvasRenderingContext2D | null = null;
    let width = 0;
    let frame = 0;
    let last = 0;
    const still = wantsLessMotion();

    const draw = (t: number) => {
      if (!g || !width) return;
      const room = Math.max(1, Math.floor(width / GAP));
      const shown = members.length > room ? members.slice(0, room - 1) : members;
      g.clearRect(0, 0, width, ROW_H);
      g.fillStyle = style.getPropertyValue('--border');
      g.beginPath();
      g.roundRect(0, ROW_H - 6, width, 5, 2.5);
      g.fill();
      shown.forEach((m, i) => {
        const x = 20 + i * GAP;
        const feet = ROW_H - 5;
        if (m.state === 'working') {
          const look = lookOf(m.employeeId);
          drawFigure(g!, x, feet, UNIT, { ...look, face: 1, t: t + look.shift });
          return;
        }
        g!.fillStyle = style.getPropertyValue('--muted-foreground');
        g!.globalAlpha = m.state === 'finished' ? 0.55 : 0.28;
        g!.beginPath();
        g!.arc(x, feet - 38, 6, 0, Math.PI * 2);
        g!.fill();
        g!.beginPath();
        g!.roundRect(x - 6, feet - 30, 12, 30, 6);
        g!.fill();
        g!.globalAlpha = 1;
      });
      if (shown.length < members.length) {
        g.fillStyle = style.getPropertyValue('--muted-foreground');
        g.font = '600 14px "Public Sans", sans-serif';
        g.fillText(`+${members.length - shown.length}`, 8 + shown.length * GAP, ROW_H - 22);
      }
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      last = now;
      draw(now / 1000);
    };
    const size = new ResizeObserver(() => {
      width = canvas.clientWidth;
      g = fitCanvas(canvas, width, ROW_H);
      draw(1);
    });
    size.observe(canvas);
    // Rows scrolled out of sight stop moving
    const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e?.isIntersecting && !still) frame = requestAnimationFrame(tick);
    });
    seen?.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen?.disconnect();
    };
  }, [members]);
  return <canvas ref={ref} aria-hidden className="block w-full" style={{ height: ROW_H }} />;
}
