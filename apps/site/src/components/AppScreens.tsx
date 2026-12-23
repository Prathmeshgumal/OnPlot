import type { CSSProperties, ReactNode } from 'react';
import { BUILDINGS, ROADS } from '../world/pune';
import { clamp } from '@onplot/drawings';
import { formatTime, SITES, siteOf, workerById, WORKERS } from '../world/people';
import { APP, OPENING, OWNER_MAP, type PhoneStep } from '../world/timeline';

/**
 * Copies of two real screens from apps/mobile, with the same words, colours and sizes:
 * the worker's Home (HomeScreen, ResultView) and the admin's Today (TodayScreen).
 * Sizes are app pixels on a 360 x 720 phone; --u scales them to the phone drawn on the page.
 */

const PATHS = {
  checkIn: ['M15 4h4v16h-4', 'm10 16 4-4-4-4', 'M14 12H3'],
  checkOut: ['M9 4H5v16h4', 'm14 16 4-4-4-4', 'M18 12H8'],
  home: ['M3 11 12 4l9 7', 'M5 10v10h14V10'],
  calendar: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18M8 3v4M16 3v4'],
  pin: ['M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z', 'M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'],
  check: ['M20 6 9 17l-5-5'],
  fence: ['M4 21V6l2-2 2 2v15', 'M16 21V6l2-2 2 2v15', 'M8 10h8M8 16h8'],
  person: ['M20 21a8 8 0 0 0-16 0', 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z'],
  bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10 21h4'],
  chevron: ['m9 18 6-6-6-6'],
  users: ['M16 21a6 6 0 0 0-12 0', 'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', 'M22 21a6 6 0 0 0-4-5.7', 'M16 4.1a4 4 0 0 1 0 7.8'],
  map: ['M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z', 'M9 4v14M15 6v14'],
  list: ['M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
  locate: ['M12 2v3M12 19v3M2 12h3M19 12h3', 'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0z', 'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z'],
  refresh: ['M21 12a9 9 0 1 1-2.6-6.4', 'M21 3v6h-6'],
  sliders: ['M4 7h10M18 7h2M4 17h2M10 17h10', 'M18 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0z', 'M10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z'],
};

const u = (n: number) => `calc(var(--u) * ${n})`;

function Icon({ name, size, stroke = 2 }: { name: keyof typeof PATHS; size: number; stroke?: number }) {
  return (
    <svg viewBox="0 0 24 24" className="app-icon" style={{ width: u(size), height: u(size), strokeWidth: stroke }}>
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function Tabs({ items }: { items: [keyof typeof PATHS, string][] }) {
  return (
    <div className="app-tabs">
      {items.map(([icon, label], i) => (
        <span key={label} className={i === 0 ? 'on' : undefined}>
          <Icon name={icon} size={22} stroke={i === 0 ? 2.3 : 1.8} />
          {label}
        </span>
      ))}
    </div>
  );
}

function Screen({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`app ${className}`}>
      <div className="app-body">{children}</div>
    </div>
  );
}

const RAMESH = workerById('ramesh')!;
const HOME = siteOf(RAMESH);
const isNear = (x: number, y: number) => Math.hypot(x - HOME.x, y - HOME.y) < 170;
const NEARBY = BUILDINGS.filter((b) => isNear(b.x, b.y));
const STREETS = ROADS.map((r) => ({
  width: r.width,
  d: r.lines
    .filter((line) => line.some(([x, y]) => isNear(x, y)))
    .map((line) => `M${line.map(([x, y]) => `${x - HOME.x} ${y - HOME.y}`).join('L')}`)
    .join(''),
})).filter((r) => r.d);

/** The site and the worker's blue dot, seen from above and turned the same way as the big map. */
function SiteMap({ x, y }: { x: number; y: number }) {
  return (
    <svg className="app-map" viewBox="-85 -85 170 170" preserveAspectRatio="xMidYMid slice">
      <g transform="rotate(45)">
        {STREETS.map((r) => (
          <path key={r.width} d={r.d} stroke="#fff" strokeWidth={r.width * 1.3} fill="none" />
        ))}
        {NEARBY.map((b) => (
          <polygon
            key={`${b.x},${b.y}`}
            points={b.outline.map(([x, y]) => `${x - HOME.x},${y - HOME.y}`).join(' ')}
            fill="#d9d0c9"
          />
        ))}
        <circle r={HOME.r} fill="#b8480f" fillOpacity="0.14" stroke="#b8480f" strokeWidth="1.3" />
        <circle r="5" fill="#1b1d1f" stroke="#fff" strokeWidth="1.6" />
        <circle cx={x} cy={y} r={RAMESH.accuracy} fill="#1f4e8c" fillOpacity="0.14" stroke="#1f4e8c" strokeWidth="0.5" />
        <circle cx={x} cy={y} r="3.8" fill="#1f4e8c" stroke="#fff" strokeWidth="1.1" />
      </g>
    </svg>
  );
}

interface WorkerPhoneProps {
  step: PhoneStep;
  /** Metres from the middle of the site. */
  x: number;
  y: number;
}

export function WorkerPhone({ step, x, y }: WorkerPhoneProps) {
  const metres = Math.round(Math.hypot(x, y));
  const inside = metres <= HOME.r;
  const working = step === 'working';
  return (
    <div className="phone" role="img" aria-label="Ramesh’s phone. Checking in from outside the site is refused; inside, it is saved.">
      <Screen>
        <div className="app-hello">
          <span>Tuesday, 22 December</span>
          <b>Namaste, Ramesh</b>
        </div>
        {working ? (
          <div className="app-working">
            <span>
              <i />
              Working
            </span>
            <b>Since {formatTime(RAMESH.in)}</b>
            <small>{HOME.name} · 0 h 0 min so far</small>
          </div>
        ) : (
          <div className="app-site">
            <span>
              <Icon name="pin" size={24} />
            </span>
            <div>
              <small>Your site</small>
              <b>{HOME.name}</b>
            </div>
          </div>
        )}
        <div className="app-preview">
          <SiteMap x={x} y={y} />
          <span className="app-locate">
            <Icon name="locate" size={22} />
          </span>
          <p>
            <i style={{ background: inside ? '#15803d' : '#e0500f' }} />
            {inside
              ? `Inside the site · ${metres} m from the centre · ±${RAMESH.accuracy} m`
              : `Outside the site · ${metres} m away`}
          </p>
        </div>
        <div className="app-action">
          <div className={working ? 'app-button out' : 'app-button'}>
            <Icon name={working ? 'checkOut' : 'checkIn'} size={20} />
            {working ? 'CHECK OUT' : 'CHECK IN'}
          </div>
          <small>
            {working ? <Icon name="bell" size={16} /> : null}
            {working ? 'Reminder at 7:00 PM' : 'Stand inside the site, then tap'}
          </small>
        </div>
        <Tabs items={[['home', 'Home'], ['calendar', 'My attendance'], ['person', 'Profile']]} />

        <div className={`app-result problem ${step === 'refused' ? 'shown' : ''}`}>
          <div>
            <span>
              <Icon name="fence" size={84} stroke={2.4} />
            </span>
            <b>You are {metres} m away from the site</b>
            <p>Walk closer and try again</p>
            <em>Not saved</em>
          </div>
          <strong>
            <Icon name="refresh" size={24} />
            Try again
          </strong>
        </div>
        <div className={`app-result success ${step === 'saved' ? 'shown' : ''}`}>
          <div>
            <span>
              <Icon name="check" size={84} stroke={2.4} />
            </span>
            <b>Attendance saved</b>
            <p>Checked in at</p>
            <time>{formatTime(RAMESH.in)}</time>
          </div>
          <strong>OK</strong>
        </div>
      </Screen>
    </div>
  );
}

const BY_CHECK_IN = [...WORKERS].sort((a, b) => a.in - b.in);
const TO_REVIEW = WORKERS.filter((w) => w.fakeGps).length;
const NOT_IN = 2;

const STATS: [value: number, label: string, tone?: 'green' | 'danger'][] = [
  [WORKERS.length, 'Working now', 'green'],
  [WORKERS.length, 'Checked in'],
  [0, 'Completed'],
  [NOT_IN, 'Not yet in'],
  [0, 'Missed check-outs'],
  [TO_REVIEW, 'Needs review', 'danger'],
  [0, 'Refused today'],
  [WORKERS.length + NOT_IN, 'Active employees'],
];

const TAG = { width: 128, height: 30 };

/** One name tag per site, worded as the app words a group of people. */
const TAGS = SITES.map((s) => {
  const here = BY_CHECK_IN.filter((w) => w.site === s.id);
  const dx = s.x - OWNER_MAP.x;
  const dy = s.y - OWNER_MAP.y;
  return {
    id: s.id,
    count: here.length,
    label: `${here[0]!.name}, ${here[1]!.name} +${here.length - 2}`,
    review: here.some((w) => w.fakeGps),
    // Same angle as the big map, measured from the left and top of the map card
    x: clamp((APP.width - 34) / 2 + (dx - dy) * 0.866 * OWNER_MAP.scale, 68, APP.width - 34 - 68),
    y: APP.mapHeight / 2 + (dx + dy) * 0.5 * OWNER_MAP.scale,
    below: false,
  };
});
// Where two would overlap, the later one hangs below its site
TAGS.forEach((t, i) => {
  if (TAGS.slice(0, i).some((q) => Math.abs(q.x - t.x) < TAG.width && Math.abs(q.y - t.y) < TAG.height)) t.below = true;
});

/** The map card is a hole: the big map behind the page shows through it. */
export function OwnerToday() {
  return (
    <Screen className="app-owner">
      <div className="app-hole" style={{ top: u(APP.mapTop), height: u(APP.mapHeight) }}>
        {TAGS.map((t) => (
          <span key={t.id} className={`app-tag${t.review ? ' review' : ''}${t.below ? ' below' : ''}`} style={{ left: u(t.x), top: u(t.y) } as CSSProperties}>
            <i>{t.count}</i>
            {t.label}
          </span>
        ))}
        <span className="app-locate">
          <Icon name="locate" size={22} />
        </span>
      </div>
      <div className="app-title">
        <span>
          <i />
          Tue 22 Dec · Updated {formatTime(OPENING)}
        </span>
        <b>Today</b>
      </div>
      <div className="app-stats">
        {STATS.map(([value, label, tone]) => (
          <div key={label} className={tone}>
            <b>{value}</b>
            {label}
          </div>
        ))}
      </div>
      <div className="app-card-head" style={{ top: u(APP.mapTop - 46) }}>
        <b>On site today</b>
        <span>
          Also show finished
          <i />
        </span>
      </div>
      <div className="app-list" style={{ top: u(APP.mapTop + APP.mapHeight + 16) }}>
        <p>
          <b>Working now</b>
          <span>{WORKERS.length}</span>
        </p>
        {BY_CHECK_IN.slice(0, 2).map((w) => (
          <div key={w.id}>
            <i>{w.name[0]}</i>
            <span>
              <b>{w.name}</b>
              {siteOf(w).name} · since {formatTime(w.in)}
            </span>
            <Icon name="chevron" size={18} />
          </div>
        ))}
      </div>
      <Tabs items={[['home', 'Today'], ['users', 'Employees'], ['map', 'Sites'], ['list', 'Attendance'], ['sliders', 'Settings']]} />
    </Screen>
  );
}
