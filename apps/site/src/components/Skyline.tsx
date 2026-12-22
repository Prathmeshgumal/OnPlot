import { useEffect, useRef } from 'react';
import { BED, cargo, crane, GROUND, PARKED, pose, STILL, tower, type Shape } from './crane';

const TOWER = tower();
const CARGO = cargo();
/** Everything here moves slowly, so this many pictures a second is enough, and leaves the computer alone in between. */
const PICTURES = 24;
/** The part of the drawing the crane can reach. */
const REACH = { x: -340, y: -80, w: 990, h: 1056 };
/** The truck's box, and the middle of its bed inside it. */
const TRUCK = { w: 250, h: 116, bed: 156 };
/** Seconds for each cloud to cross the window, and where it starts. */
const CLOUDS = [[80, 29.5], [110, 84.5], [95, 5.5]] as const;

/** What moves on a worker: from and to in degrees, seconds each way, and the joint it turns around. */
const MOVES = {
  wave: [-14, 16, 0.7, 9, -41],
  guide: [-14, 16, 1.1, 9, -41],
  hook: [-8, 8, 0.5, 9, -41],
  hammer: [-38, 14, 0.6, 9, -41],
  dig: [2, 14, 1.3, 0, -22],
} as const;

const Shapes = ({ shapes }: { shapes: Shape[] }) =>
  shapes.map(({ d, fill, stroke, width, opacity }, i) => (
    <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={width} opacity={opacity} strokeLinecap="round" strokeLinejoin="round" />
  ));

/** One arm, from the shoulder to the hand, for each thing a worker can be doing. */
const ARMS = {
  stand: ['M-9-41l-3 17', 'M9-41l3 17'],
  guide: ['M-8-41l-9-14', 'M9-41l13-13'],
  hammer: ['M-9-41l-3 17', 'M8-41l13 7'],
  wave: ['M-9-41l-3 17', 'M9-41l9-17'],
  hook: ['M-7-41l14-8', 'M8-41l13-7'],
  dig: ['M-7-40l17 13', 'M8-41l13 7'],
} as const;

function Worker({ x, y, size = 1, flip, hat, vest, skin, pose }: {
  x: number;
  y: number;
  size?: number;
  flip?: boolean;
  hat: string;
  vest: string;
  skin: string;
  pose: keyof typeof ARMS;
}) {
  const [back, front] = ARMS[pose];
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`} strokeLinecap="round" fill="none">
      <path d={back} stroke={skin} strokeWidth="6" />
      {['M-5-23V-4', 'M5-23V-4'].map((d) => (
        <g key={d}>
          <path d={d} stroke="#2f4858" strokeWidth="8" />
          <path d={d.replace(/-23V-4/, '-2h4')} stroke="#17171a" strokeWidth="5" />
        </g>
      ))}
      <g data-moves={pose === 'dig' ? 'dig' : undefined}>
        <rect x="-11" y="-47" width="22" height="27" rx="7" fill={vest} />
        <path d="M-10.5-32h21" stroke="#fff6d8" strokeWidth="4" strokeLinecap="butt" />
        <circle cy="-54" r="7.5" fill={skin} />
        <path d="M-9-56a9 9.5 0 0 1 18 0z" fill={hat} />
        <path d="M-9-56H12" stroke={hat} strokeWidth="3.5" />
        <g data-moves={pose in MOVES && pose !== 'dig' ? pose : undefined}>
          {pose === 'hammer' ? <path d="M21-34l4-13M20-48l10 3" stroke="#17171a" strokeWidth="3.5" /> : null}
          {pose === 'dig' ? <path d="M8-32L38-8M36-13l8 9" stroke="#5e2f1c" strokeWidth="4" /> : null}
          <path d={front} stroke={skin} strokeWidth="6" />
        </g>
      </g>
    </g>
  );
}

/** The two who hook the girder up, once for each thing they do. Only one of the three shows at a time. */
function Riggers() {
  const left = { size: 1.3, hat: '#ffd24a', vest: '#e8551f', skin: '#7d4a2a' };
  const right = { size: 1.3, hat: '#e5484d', vest: '#ffd24a', skin: '#a4653b' };
  return (
    <g className="riggers" transform={`translate(${PARKED} ${GROUND + 6})`} data-doing={pose(STILL).riggers}>
      {(['hook', 'signal', 'stand'] as const).map((doing) => (
        <g key={doing} className={`when-${doing}`}>
          <Worker {...left} x={-62} y={0} pose={doing === 'signal' ? 'wave' : doing} />
          <Worker {...right} x={66} y={0} pose={doing === 'signal' ? 'guide' : doing} flip />
        </g>
      ))}
    </g>
  );
}

function Truck() {
  const wheel = (x: number) => (
    <g key={x} transform={`translate(${x} 98)`}>
      <g className="wheel">
        <circle r="17" fill="#17171a" />
        <circle r="8" fill="#d9d4c7" />
        <path d="M-8 0H8M0-8V8" stroke="#17171a" strokeWidth="2.5" />
      </g>
    </g>
  );
  return (
    <svg
      viewBox={`0 0 ${TRUCK.w} ${TRUCK.h}`}
      className="truck"
      fill="none"
      style={{ left: `${(PARKED - TRUCK.bed) / 10}%`, top: `${(GROUND - TRUCK.h + 1) / 10}%`, width: `${TRUCK.w / 10}%` }}
    >
      <g className="cargo" transform={`translate(${TRUCK.bed - PARKED} ${73 - BED})`}>
        <Shapes shapes={CARGO} />
      </g>
      <path d="M66 73h182v14H66z" fill="#2f4858" />
      <path d="M58 87h184v8H58z" fill="#223642" />
      <path d="M68 34h6v40h-6z" fill="#2f4858" />
      <path d="M22 14h36a6 6 0 0 1 6 6v74H6V54z" fill="#2f6f8f" />
      <path d="M26 24h24v28H13z" fill="#cfe6ea" />
      <path d="M6 82h58v12H6z" fill="#285f7b" />
      <path d="M4 70h8v8H4z" fill="#ffd24a" />
      {[36, 180, 218].map(wheel)}
    </svg>
  );
}

/** Outlines of the parts that never change, so they are worked out only once. */
const outlines = new WeakMap<Shape, Path2D>();
function outline(shape: Shape) {
  let path = outlines.get(shape);
  if (!path) outlines.set(shape, (path = new Path2D(shape.d)));
  return path;
}

function paint(canvas: HTMLCanvasElement, seconds: number) {
  const scale = canvas.width / REACH.w;
  const pen = canvas.getContext('2d');
  if (!pen) return;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(scale, 0, 0, scale, -REACH.x * scale, -REACH.y * scale);
  pen.lineCap = pen.lineJoin = 'round';
  for (const shape of crane(seconds)) {
    const { fill, stroke, width = 1, opacity = 1 } = shape;
    const path = outline(shape);
    pen.globalAlpha = opacity;
    if (fill) {
      pen.fillStyle = fill;
      pen.fill(path);
    }
    if (stroke) {
      pen.strokeStyle = stroke;
      pen.lineWidth = width;
      pen.stroke(path);
    }
  }
}

/** Clouds, workers, and a crane over a half-built tower. As tall as the window, so tall windows are not left empty. */
export function Skyline() {
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scene.current!;
    const site = box.closest('.site')!;
    const canvas = box.querySelector('canvas')!;
    const truck = box.querySelector<SVGElement>('.truck')!;
    const wheels = [...truck.querySelectorAll('.wheel')];
    const riggers = box.querySelector('.riggers')!;
    const clouds = [...box.querySelectorAll<SVGElement>('.owner-clouds svg')];
    const movers = [...box.querySelectorAll<SVGElement>('[data-moves]')].map((el) => ({ el, move: MOVES[el.dataset.moves as keyof typeof MOVES] }));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    let frame = 0;
    let last = 0;
    let seconds = STILL;
    let painted = '';

    const draw = () => {
      const now = pose(seconds);
      // The truck comes and goes while the crane stands still
      const crane = [now.angle, now.reach, now.drop, now.yaw, now.sway, now.lifted, now.placed, now.kept, canvas.width].join();
      if (crane !== painted) paint(canvas, seconds);
      painted = crane;
      truck.style.transform = `translateX(${((now.truck / TRUCK.w) * 100).toFixed(2)}%)`;
      truck.toggleAttribute('data-loaded', now.loaded);
      const turn = `rotate(${Math.round((now.truck / 17) * 57.3)})`;
      if (wheels[0]!.getAttribute('transform') !== turn) wheels.forEach((w) => w.setAttribute('transform', turn));
      if (riggers.getAttribute('data-doing') !== now.riggers) riggers.setAttribute('data-doing', now.riggers);
      clouds.forEach((cloud, i) => {
        const [crossing, start] = CLOUDS[i]!;
        cloud.style.transform = `translateX(${((((seconds + start) % crossing) / crossing) * 125 - 20).toFixed(2)}vw)`;
      });
      for (const { el, move } of movers) {
        const [from, to, each, x, y] = move;
        const k = (1 - Math.cos((seconds / each) * Math.PI)) / 2;
        el.setAttribute('transform', `rotate(${(from + (to - from) * k).toFixed(1)} ${x} ${y})`);
      }
    };
    const tick = (now: number) => {
      seconds += Math.min(0.1, (now - last) / 1000);
      last = now;
      draw();
      timer = window.setTimeout(() => (frame = requestAnimationFrame(tick)), 1000 / PICTURES - 6);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      timer = frame = 0;
    };
    // Works only while this scene is on screen
    const check = () => {
      const on = site.hasAttribute('data-owner') && !site.hasAttribute('data-asked') && !still.matches && canvas.width > 0;
      if (on === !!frame) return;
      stop();
      last = performance.now();
      if (on) frame = requestAnimationFrame(tick);
    };
    const sizes = new ResizeObserver(() => {
      canvas.width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.5));
      canvas.height = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 1.5));
      painted = '';
      if (canvas.width) draw();
      check();
    });
    sizes.observe(canvas);
    const watcher = new MutationObserver(check);
    watcher.observe(site, { attributeFilter: ['data-owner', 'data-asked'] });
    still.addEventListener('change', check);
    return () => {
      stop();
      sizes.disconnect();
      watcher.disconnect();
      still.removeEventListener('change', check);
    };
  }, []);

  return (
    <div ref={scene}>
      <div className="owner-clouds">
        {CLOUDS.map(([crossing]) => (
          <svg key={crossing} viewBox="0 -14 190 96" fill="#fbc57a">
            <path d="M28 80a26 26 0 0 1 6-51 44 44 0 0 1 82-14 34 34 0 0 1 50 24 21 21 0 0 1 4 41z" />
          </svg>
        ))}
      </div>
      <div className="owner-crane">
        <svg viewBox="0 0 1000 1000" fill="none">
          <Shapes shapes={TOWER} />
          <g fill="#f9c680">
            {[586, 650, 714, 778, 842, 906].flatMap((y) => [104, 182, 260, 338].map((x) => <rect key={`${x} ${y}`} x={x + 17} y={y + 18} width="44" height="32" rx="4" />))}
          </g>
          <path d={`M-4000 ${GROUND - 24}H4000V1200H-4000z`} fill="#e39a47" />
          <path d={`M-690 ${GROUND - 10}c24-40 46-56 68-56s46 16 76 56z`} fill="#d98c38" />
          <Worker x={-560} y={GROUND - 10} size={1.3} hat="#ffffff" vest="#3a86a8" skin="#8f5732" pose="dig" flip />
          <Worker x={-345} y={GROUND - 14} size={1.25} hat="#ffffff" vest="#3a86a8" skin="#c4825a" pose="wave" />
        </svg>
        <Truck />
        <canvas style={{ left: `${REACH.x / 10}%`, top: `${REACH.y / 10}%`, width: `${REACH.w / 10}%`, height: `${REACH.h / 10}%` }} />
        <svg viewBox="0 0 1000 1000" fill="none">
          <Worker x={142} y={325} hat="#ffffff" vest="#e8551f" skin="#a4653b" pose="guide" />
          <Worker x={380} y={325} hat="#ffd24a" vest="#3a86a8" skin="#7d4a2a" pose="guide" flip />
          <Worker x={222} y={389} size={0.8} hat="#e5484d" vest="#ffd24a" skin="#c4825a" pose="hammer" />
          <Worker x={142} y={453} size={0.8} hat="#ffd24a" vest="#e8551f" skin="#8f5732" pose="stand" />
          <Worker x={300} y={453} size={0.8} hat="#3a86a8" vest="#ffd24a" skin="#a4653b" pose="stand" flip />
          <Riggers />
        </svg>
      </div>
    </div>
  );
}
