import { describe, expect, it } from 'vitest';
import { BLOCKS } from './city';
import { mix, project, unproject } from './iso';
import { at, formatTime, formatWorked, isWorking, placeWorker, SITES, siteOf, workerById, WORKERS, workingCount } from './people';
import { OPENING, arrivalAt, clockAt, momentAt, STOPS, viewAt } from './timeline';

const desktop = { w: 1440, h: 810, mobile: false };
const ranges = STOPS.map((_, i) => ({ start: i * 1000, end: i * 1000 + 500 }));

describe('map maths', () => {
  it('finds the ground point under a screen point', () => {
    const v = { x: 12, y: -40, s: 3.3, ax: 700, ay: 400 };
    const [x, y] = unproject(v, ...project(v, 55, 21));
    expect(x).toBeCloseTo(55);
    expect(y).toBeCloseTo(21);
  });

  it('mixes colours', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});

describe('people', () => {
  it('have unique ids', () => {
    expect(new Set(WORKERS.map((w) => w.id)).size).toBe(WORKERS.length);
  });

  it.each(WORKERS)('$name stays inside the site all day', (w) => {
    for (let t = 0; t < 60; t += 0.5) {
      const q = placeWorker(w, t);
      expect(Math.hypot(q.x, q.y)).toBeLessThanOrEqual(siteOf(w).r);
    }
  });

  it('are all working when the page opens', () => {
    const open = OPENING;
    expect(WORKERS.every((w) => isWorking(w, open))).toBe(true);
    expect(SITES.reduce((n, s) => n + workingCount(s.id, open), 0)).toBe(WORKERS.length);
  });

  it('shows times and hours worked', () => {
    expect(formatTime(at('0:05'))).toBe('12:05 AM');
    expect(formatTime(at('19:00') + 24 * 60)).toBe('7:00 PM');
    expect(formatWorked(workerById('sunita')!, at('11:24') + 0.5)).toBe('3h 26m 30s');
  });
});

it('keeps city blocks off the building sites', () => {
  for (const b of BLOCKS)
    for (const s of SITES) expect(Math.hypot(b.x - s.x, b.y - s.y)).toBeGreaterThan(s.r + 14);
});

describe('scroll timeline', () => {
  it('shows the missed check-out only after midnight', () => {
    const reminder = STOPS.findIndex((s) => s.id === 'reminder');
    const clock = (hold: number) => clockAt({ index: reminder, travel: 1, hold });
    expect(clock(0)).toBe(at('19:00'));
    expect(clock(0.62)).toBeGreaterThan(24 * 60);
  });

  it('moves from stop to stop', () => {
    expect(momentAt(0, ranges)).toEqual({ index: 0, travel: 1, hold: 0 });
    expect(momentAt(750, ranges)).toEqual({ index: 1, travel: 0.5, hold: 0 });
    expect(momentAt(1250, ranges)).toEqual({ index: 1, travel: 1, hold: 0.5 });
    expect(momentAt(1e9, ranges)).toEqual({ index: STOPS.length - 1, travel: 1, hold: 1 });
  });

  it('never jumps the camera or the clock', () => {
    let last = viewAt(momentAt(0, ranges), desktop);
    let clock = clockAt(momentAt(0, ranges));
    for (let y = 1; y <= 6500; y++) {
      const m = momentAt(y, ranges);
      const v = viewAt(m, desktop);
      expect(Math.hypot(v.x - last.x, v.y - last.y)).toBeLessThan(3);
      expect(Math.abs(Math.log(v.s / last.s))).toBeLessThan(0.05);
      expect(Math.abs(clockAt(m) - clock)).toBeLessThan(6);
      last = v;
      clock = clockAt(m);
    }
  });

  it('only checks Ramesh in once he is inside', () => {
    const r = SITES[0]!.r;
    for (let y = 750; y <= 1500; y += 5) {
      const a = arrivalAt(momentAt(y, ranges))!;
      if (a.checkedIn) expect(Math.hypot(a.x, 17)).toBeLessThan(r);
    }
    expect(Math.hypot(arrivalAt(momentAt(1000, ranges))!.x, 17)).toBeGreaterThan(r);
    expect(arrivalAt(momentAt(1500, ranges))!.checkedIn).toBe(true);
  });
});
