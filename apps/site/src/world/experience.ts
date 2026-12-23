import { clamp, lerp, Painter, project, unproject, type View } from '@onplot/drawings';
import { SITES, siteOf, workerById, placeWorker, type SiteKind } from './people';
import { flightOf, fold, FOLDED } from './flights';
import { Journey } from './journey';
import { drawFrame, type Frame, type Hit } from './renderer';
import {
  arrivalAt,
  clockAt,
  momentAt,
  PHONE_ASPECT,
  phoneCrop,
  STOPS,
  viewAt,
  VIEWPOINT,
  type Moment,
  type Range,
  type Screen,
} from './timeline';

export interface FrameInfo {
  moment: Moment;
  minutes: number;
  /** Id of the open worker card, and where that worker is on screen. */
  selected: string | null;
  anchor: { x: number; y: number } | null;
  arrival: ReturnType<typeof arrivalAt>;
  /** Map shrinking onto the owner's phone, then the owner's reaction; both 0 to 1. */
  shrink: number;
  joy: number;
  dragging: boolean;
  /** The visitor has taken over the map on the opening screen. */
  free: boolean;
}

interface Options {
  canvas: HTMLCanvasElement;
  map: HTMLElement;
  sections: () => HTMLElement[];
  phoneScreen: () => DOMRect | undefined;
  onFrame: (info: FrameInfo) => void;
}

type Camera = Pick<View, 'x' | 'y' | 's'>;

const MAX_ZOOM = 24;
/** How far the middle of the screen can be dragged, in metres. */
const EAST = [-720, 640] as const;
const SOUTH = [-790, 620] as const;
const CLICK_SLOP = 6;
/** Redraws a second while nobody is moving the map. Less work means a cooler laptop and a longer battery. */
const IDLE_FPS = 24;
/** Milliseconds between looks once the finished map lies still on the phone. Scrolling wakes it at once. */
const RESTING = 400;

/** Runs the map: scrolling flies the camera, dragging takes it over, scrolling again hands it back. */
export class Experience {
  private p: Painter;
  private screen: Screen = { w: 1, h: 1, mobile: false };
  private ranges: Range[] = [];
  private view: View = { x: 0, y: 0, s: 1, ax: 0, ay: 0 };
  private hits: Hit[] = [];
  private user: Camera | null = null;
  private fly: Camera | null = null;
  private weight = 0;
  private releasing = false;
  private scrollAtTakeover = 0;
  private velocity = { x: 0, y: 0 };
  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private picked: string | null = null;
  private dismissedStop = -1;
  private hovered: string | null = null;
  private moment: Moment = { index: 0, travel: 1, hold: 0 };
  private frame = 0;
  /** Set while asleep until the next drawing. */
  private timer = 0;
  private last = 0;
  private lastScroll = -1;
  /** Until when to draw as often as the screen can show, in ms. */
  private busyUntil = 0;
  private drawn = '';
  private journey: Journey | undefined;
  /** Until when the current flight counts as fast, in ms. */
  private fastUntil = 0;
  /** When the page was last quiet enough to start preparing the next flight. */
  private restingSince = 0;
  private started = performance.now();
  private still = matchMedia('(prefers-reduced-motion: reduce)');
  private abort = new AbortController();
  private observer: ResizeObserver;

  constructor(private o: Options) {
    this.p = new Painter(o.canvas.getContext('2d', { alpha: false })!);
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(document.body);
    this.observer.observe(o.canvas);
    this.measure();
    const on = { signal: this.abort.signal };
    const c = o.canvas;
    window.addEventListener('scroll', this.wake, { ...on, passive: true });
    c.addEventListener('pointerdown', this.wake, on);
    c.addEventListener('pointerdown', this.down, on);
    c.addEventListener('pointermove', this.move, on);
    c.addEventListener('pointerup', this.up, on);
    c.addEventListener('pointercancel', this.up, on);
    c.addEventListener('pointerleave', () => (this.hovered = null), on);
    c.addEventListener('keydown', this.key, on);
    c.addEventListener('dblclick', (e) => this.zoom(1.8, e.clientX, e.clientY), on);
    c.addEventListener('wheel', this.wheel, { ...on, passive: false });
    this.frame = requestAnimationFrame(this.tick);
  }

  destroy() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.abort.abort();
    this.observer.disconnect();
    this.journey?.clear();
  }

  /** Hand the camera back to the scroll story. */
  release() {
    this.releasing = true;
    this.picked = null;
    this.fly = null;
  }

  select(id: string | null) {
    this.picked = id;
    if (!id) {
      this.dismissedStop = this.moment.index;
      return;
    }
    const w = workerById(id);
    if (!w) return;
    const site = siteOf(w);
    const spot = placeWorker(w, this.time());
    // Aim above the feet, so people on scaffolds end up in the middle too.
    const up = spot.z + 4;
    this.flyTo(site.x + spot.x - up, site.y + spot.y - up, Math.max(this.view.s, this.close()));
  }

  visit(id: SiteKind) {
    this.picked = null;
    if (id === 'dig') {
      // Step back far enough to take in the street, the metro and the offices too
      const { x, y, span } = VIEWPOINT;
      this.flyTo(x, y, this.screen.mobile ? this.screen.w / 135 : this.screen.h / span);
      return;
    }
    const site = SITES.find((s) => s.id === id)!;
    this.flyTo(site.x, site.y, Math.min(this.screen.w / 130, this.screen.h / 105));
  }

  zoom(factor: number, px = this.view.ax, py = this.view.ay) {
    const cam = this.take();
    const from = this.fly ?? cam;
    const s = this.limitZoom(from.s * factor);
    // Keep the ground under the pointer where it is.
    const view = { ...this.view, ...from };
    const [gx, gy] = unproject(view, px, py);
    const [nx, ny] = unproject({ ...view, s }, px, py);
    this.fly = this.bound({ x: from.x + gx - nx, y: from.y + gy - ny, s });
  }

  private close = () => (this.screen.mobile ? 9 : 11);
  private time = () => (this.still.matches ? 3 : (performance.now() - this.started) / 1000);
  private farthest = () => Math.max(this.screen.w / 620, this.screen.h / 360);
  private limitZoom = (s: number) => clamp(s, this.farthest(), MAX_ZOOM);
  private atOwner = () => STOPS[this.moment.index]!.id === 'owner';

  private bound(c: Camera): Camera {
    return { x: clamp(c.x, ...EAST), y: clamp(c.y, ...SOUTH), s: c.s };
  }

  /** The visitor now controls the camera, starting from what is on screen. */
  private take(): Camera {
    if (!this.user || this.weight < 1) {
      this.user = { x: this.view.x, y: this.view.y, s: this.view.s };
      this.fly = null;
    }
    this.weight = 1;
    this.releasing = false;
    this.scrollAtTakeover = window.scrollY;
    return this.user;
  }

  private flyTo(x: number, y: number, s: number) {
    this.take();
    this.velocity = { x: 0, y: 0 };
    this.fly = this.bound({ x, y, s: this.limitZoom(s) });
  }

  private ratio = 1;

  /** Uses spare time to paint the flights on either side of this scene. */
  private prepare(now: number, ms: number) {
    if (this.still.matches || now < this.fastUntil) {
      this.restingSince = now;
      return;
    }
    // Let the scene itself settle first
    if (now - this.restingSince < 120) return;
    const { index, travel, hold } = this.moment;
    if (hold >= FOLDED) return;
    // From the last scene, the flight after it is the zoom onto the owner's phone
    const sides = travel < 1 ? [index] : [index + 1, index];
    this.journey?.prepare(sides.filter((i) => i > 0), ms);
  }

  private measure() {
    const { canvas } = this.o;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    this.p.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawn = '';
    this.wake();
    if (!this.journey || w !== this.screen.w || h !== this.screen.h || dpr !== this.ratio) {
      this.journey?.clear();
      this.journey = new Journey({ w, h, mobile: w < 860 }, dpr, this.time);
    }
    this.ratio = dpr;
    this.screen = { w, h, mobile: w < 860 };
    this.ranges = this.o.sections().map((el) => {
      // The questions slide over the last screenful of a covered section, so its scene ends before that
      const rest = 'covered' in el.dataset ? 2 * h : h;
      return { start: el.offsetTop, end: Math.max(el.offsetTop, el.offsetTop + el.offsetHeight - rest) };
    });
  }

  private down = (e: PointerEvent) => {
    if (this.atOwner() || e.button !== 0) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.o.canvas.setPointerCapture(e.pointerId);
    if (this.pointers.size === 1) this.moved = 0;
    this.velocity = { x: 0, y: 0 };
  };

  private move = (e: PointerEvent) => {
    const before = this.pointers.get(e.pointerId);
    if (!before) {
      if (e.pointerType === 'mouse') this.hover(e.clientX, e.clientY);
      return;
    }
    const others = [...this.pointers].filter(([id]) => id !== e.pointerId).map(([, q]) => q);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const dx = e.clientX - before.x;
    const dy = e.clientY - before.y;
    this.moved += Math.hypot(dx, dy);
    if (this.moved < CLICK_SLOP) return;
    const cam = this.take();
    this.fly = null;
    const other = others[0];
    if (other) {
      // Pinch: zoom around the finger that is staying still
      const k = Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
      const s = this.limitZoom(cam.s * k);
      const view = { ...this.view, ...cam };
      const [gx, gy] = unproject(view, other.x, other.y);
      const [nx, ny] = unproject({ ...view, s }, other.x, other.y);
      this.user = this.bound({ x: cam.x + gx - nx, y: cam.y + gy - ny, s });
      return;
    }
    this.pan(dx, dy);
    this.velocity = { x: lerp(this.velocity.x, dx, 0.5), y: lerp(this.velocity.y, dy, 0.5) };
  };

  private up = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return;
    if (e.type === 'pointercancel' || this.still.matches) this.velocity = { x: 0, y: 0 };
    if (e.type !== 'pointerup' || this.moved >= CLICK_SLOP || this.pointers.size) return;
    const hit = this.hitAt(e.clientX, e.clientY);
    if (hit?.kind === 'worker') this.select(hit.id);
    else if (hit?.kind === 'site') this.visit(hit.id);
    else if (this.picked) this.select(null);
  };

  private pan(dx: number, dy: number) {
    const cam = this.take();
    const view = { ...this.view, ...cam };
    const [x0, y0] = unproject(view, 0, 0);
    const [x1, y1] = unproject(view, dx, dy);
    this.user = this.bound({ x: cam.x - (x1 - x0), y: cam.y - (y1 - y0), s: cam.s });
  }

  private wheel = (e: WheelEvent) => {
    // Plain scrolling moves the story on; Ctrl + scroll (or a trackpad pinch) zooms, as on Google Maps.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (!this.atOwner()) this.zoom(Math.exp(-clamp(e.deltaY, -60, 60) * 0.012), e.clientX, e.clientY);
  };

  private key = (e: KeyboardEvent) => {
    if (this.atOwner() || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = 90;
    const pans: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const by = pans[e.key];
    if (by) {
      this.fly = null;
      this.pan(...by);
    } else if (e.key === '+' || e.key === '=') this.zoom(1.5);
    else if (e.key === '-') this.zoom(1 / 1.5);
    else if (e.key === 'Escape') this.select(null);
    else if (e.key === 'Enter') {
      const { ax, ay } = this.view;
      const near = this.hits
        .filter((q) => q.kind === 'worker')
        .sort((a, b) => Math.hypot(a.x - ax, a.y - ay) - Math.hypot(b.x - ax, b.y - ay))[0];
      if (near) this.select(near.id);
    } else return;
    e.preventDefault();
  };

  private hitAt(x: number, y: number): Hit | undefined {
    const inside = this.hits.filter((q) =>
      q.kind === 'site'
        ? Math.abs(q.x - x) < q.w / 2 && Math.abs(q.y - y) < q.h / 2
        : Math.hypot(q.x - x, q.y - y) < q.r,
    );
    const site = inside.find((q) => q.kind === 'site');
    return site ?? inside.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  }

  private hover(x: number, y: number) {
    const hit = this.atOwner() ? undefined : this.hitAt(x, y);
    this.hovered = hit?.kind === 'worker' ? hit.id : null;
    this.o.canvas.style.cursor = this.atOwner() ? 'default' : hit ? 'pointer' : '';
  }

  private steer(dt: number, scroll: number) {
    const { user } = this;
    if (!user) return;
    if (!this.releasing && Math.abs(scroll - this.scrollAtTakeover) > 24) this.release();
    if (this.releasing) {
      this.weight *= Math.exp(-dt * 7);
      if (this.weight < 0.002) {
        this.weight = 0;
        this.user = null;
      }
      return;
    }
    if (this.fly) {
      const k = this.still.matches ? 1 : 1 - Math.exp(-dt * 5.5);
      user.x = lerp(user.x, this.fly.x, k);
      user.y = lerp(user.y, this.fly.y, k);
      user.s = Math.exp(lerp(Math.log(user.s), Math.log(this.fly.s), k));
      const { x, y, s } = this.fly;
      // Arrived: settle exactly, so the map can go back to reusing its pictures
      if (Math.hypot(x - user.x, y - user.y) * s < 0.3 && Math.abs(Math.log(s / user.s)) < 0.0005) {
        Object.assign(user, this.fly);
        this.fly = null;
      }
    } else if (!this.pointers.size && Math.hypot(this.velocity.x, this.velocity.y) > 0.3) {
      // Glide a little after letting go
      this.pan(this.velocity.x * dt * 60, this.velocity.y * dt * 60);
      const drag = Math.exp(-dt * 5);
      this.velocity = { x: this.velocity.x * drag, y: this.velocity.y * drag };
    }
  }

  private wake = () => {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = 0;
    this.frame = requestAnimationFrame(this.tick);
  };

  /** Sleeps between drawings while nobody is moving the map, so the computer can rest too. */
  private next(now: number) {
    if (now <= this.busyUntil) this.frame = requestAnimationFrame(this.tick);
    else this.timer = window.setTimeout(this.wake, this.drawn ? RESTING : 1000 / IDLE_FPS - 6);
  }

  private tick = (now: number) => {
    const scroll = window.scrollY;
    const gliding = Math.hypot(this.velocity.x, this.velocity.y) > 0.3;
    if (scroll !== this.lastScroll || this.pointers.size || this.fly || this.releasing || gliding) this.busyUntil = now + 400;
    this.lastScroll = scroll;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    let m = momentAt(scroll, this.ranges);
    // Reduced motion: cut between stops instead of flying.
    if (this.still.matches && m.travel < 1)
      m = m.travel < 0.5 ? { index: m.index - 1, travel: 1, hold: 1 } : { ...m, travel: 1 };
    if (m.index !== this.moment.index) this.dismissedStop = -1;
    this.moment = m;
    const stop = STOPS[m.index]!;
    const owner = stop.id === 'owner';
    const { screen } = this;

    if (owner && this.user && !this.releasing) this.scrollAtTakeover = -1e6;
    this.steer(dt, scroll);
    const script = viewAt(m, screen);
    const k = this.weight;
    const before = this.view;
    this.view = this.user
      ? {
          ...script,
          x: lerp(script.x, this.user.x, k),
          y: lerp(script.y, this.user.y, k),
          s: Math.exp(lerp(Math.log(script.s), Math.log(this.user.s), k)),
        }
      : script;

    const zoomed = Math.abs(Math.log(this.view.s / before.s));
    const slid = Math.hypot(this.view.x - before.x, this.view.y - before.y) * this.view.s;
    if (zoomed > 0.006 || slid > 10) this.fastUntil = now + 120;

    const t = this.time();
    const minutes = clockAt(m) + (t % 3600) / 60;
    const arrival = arrivalAt(m);
    const settled = m.travel > 0.9 && this.dismissedStop !== m.index && !this.user;
    const selected = this.picked ?? (settled ? (stop.focus ?? null) : null);

    const free = stop.id === 'hero' && this.user !== null && !this.releasing;
    const { shrink, flat, crop: visible } = fold(m, screen);
    const joy = owner ? clamp((m.hold - 0.55) / 0.25) : 0;
    const crop = phoneCrop(screen, PHONE_ASPECT);
    const rect = owner ? this.o.phoneScreen() : undefined;
    const scale = rect ? rect.height / crop.height : 1;

    // Once it is a flat street map nothing on it moves, so one drawing is enough
    const still = flat === 1 ? Object.values(this.view).join() : '';
    if (!still || still !== this.drawn) this.draw(this.view, { t, minutes, selected, arrival, shade: owner ? 1 - m.travel : stop.id === 'hero' ? 1 - k : 1, shrink, flat, crop: visible });
    this.drawn = still;
    this.prepare(now, now > this.busyUntil ? 11 : 5);
    this.shrinkMap(shrink, crop, rect, scale);
    this.o.onFrame({
      moment: m,
      minutes,
      selected,
      anchor: this.anchorOf(selected, t),
      arrival,
      shrink,
      joy,
      dragging: this.pointers.size > 0 && this.moved >= CLICK_SLOP,
      free,
    });
    this.next(now);
  };

  private draw(
    view: View,
    f: Pick<Frame, 't' | 'minutes' | 'selected' | 'arrival' | 'shade' | 'flat' | 'crop'> & { shrink: number },
  ) {
    const { screen, p } = this;
    const { crop } = f;
    p.g.save();
    if (f.shrink) {
      p.g.beginPath();
      p.g.rect(crop.x, crop.y, crop.w, crop.h);
      p.g.clip();
    }
    const route = flightOf(this.moment);
    const flying = !this.user && !!route && this.last < this.fastUntil && !!this.journey?.show(p, route.leg, route.k, view);
    this.hits = drawFrame(p, {
      ...f,
      view,
      screen,
      mode: flying ? 'flight' : 'live',
      hovered: this.hovered,
      // On the phone, the app's own name tags take over
      siteLabels: f.shrink < 0.2,
    });
    p.g.restore();
  }

  private anchorOf(id: string | null, t: number) {
    const w = workerById(id);
    if (!w) return null;
    const site = siteOf(w);
    const q = placeWorker(w, t);
    const [x, y] = project(this.view, site.x + q.x, site.y + q.y, q.z + 5);
    return { x, y };
  }

  private shrinkMap(e: number, crop: { width: number; height: number }, rect: DOMRect | undefined, scale: number) {
    const { style } = this.o.map;
    if (!e || !rect) {
      style.transform = '';
      style.clipPath = '';
      return;
    }
    const { w, h } = this.screen;
    const left = (w - crop.width) / 2;
    const top = (h - crop.height) / 2;
    const s = lerp(1, scale, e);
    const x = lerp(0, rect.left - left * scale, e);
    const y = lerp(0, rect.top - top * scale, e);
    const radius = (rect.width * 0.1 * e) / s;
    style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    style.clipPath = `inset(${top * e}px ${left * e}px round ${radius}px)`;
  }
}
