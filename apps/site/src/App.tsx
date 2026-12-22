import { useEffect, useRef, useState, type ReactNode } from 'react';
import { WorkerPhone } from './components/AppScreens';
import { OwnerBack, OwnerFront } from './components/Owner';
import { WorkerCard } from './components/WorkerCard';
import { clamp } from './world/iso';
import { Experience, type FrameInfo } from './world/experience';
import { formatTime, formatWorked, SITES, workerById, workingCount } from './world/people';
import { ARRIVAL, OPENING, STOPS, type PhoneStep, type StopId } from './world/timeline';

const GITHUB = 'https://github.com/Prathmeshgumal/OnPlot';
const CARD_WIDTH = 296;

function Actions() {
  return (
    <div className="actions">
      <a className="button" href={GITHUB}>
        View on GitHub
      </a>
      <button type="button" className="button quiet" disabled>
        Sign up <small>Coming soon</small>
      </button>
    </div>
  );
}

function Stop({ id, title, children, aside }: { id: StopId; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="stop" id={id} data-stop>
      <div className="pin">
        <div className="words">
          <h2>{title}</h2>
          {children}
        </div>
        {aside ? <div className="aside">{aside}</div> : null}
      </div>
    </section>
  );
}

type Arrival = { x: number; step: PhoneStep };

const EXPORT_ROWS = ['asha', 'mohan', 'suresh', 'rekha', 'yusuf'].map((id) => workerById(id)!);

export function App() {
  const mapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const sitesRef = useRef<HTMLDivElement>(null);
  const workedRef = useRef<HTMLElement>(null);
  const experience = useRef<Experience | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [stop, setStop] = useState<StopId>('hero');
  const [arrival, setArrival] = useState<Arrival>({ x: ARRIVAL.from, step: 'home' });
  const [late, setLate] = useState(false);
  const [exploring, setExploring] = useState(false);
  const [free, setFree] = useState(false);

  useEffect(() => {
    const root = rootRef.current!;
    // Writing to the page makes the browser lay it out again, so only write what changed
    const say = (el: HTMLElement | null, text: string) => {
      if (el && el.textContent !== text) el.textContent = text;
    };
    const written: Record<string, string> = {};
    const set = (name: string, value: string) => {
      if (written[name] === value) return;
      written[name] = value;
      root.style.setProperty(name, value);
    };
    const onFrame = (f: FrameInfo) => {
      setSelected(f.selected);
      setFree(f.free);
      setStop(STOPS[f.moment.index]!.id);
      setLate(STOPS[f.moment.index]!.id === 'reminder' && f.moment.hold > 0.62);
      if (f.arrival) {
        const { x, step } = f.arrival;
        setArrival((a) => (a.x === x && a.step === step ? a : { x, step }));
      }
      say(clockRef.current, formatTime(f.minutes));
      set('--shrink', f.shrink.toFixed(3));
      set('--joy', f.joy.toFixed(3));
      root.toggleAttribute('data-dragging', f.dragging);
      root.toggleAttribute('data-owner', f.shrink > 0.02);

      const worker = workerById(f.selected);
      const card = cardRef.current;
      if (!worker || !card || !f.anchor) return;
      say(workedRef.current, formatWorked(worker, f.minutes));
      const { innerWidth: w, innerHeight: h } = window;
      if (w < 860) {
        card.style.transform = '';
        return;
      }
      const right = f.anchor.x + 90 + CARD_WIDTH < w - 20;
      const x = right ? f.anchor.x + 90 : f.anchor.x - 90 - CARD_WIDTH;
      // Stay above the list of sites while it is on screen
      const list = sitesRef.current?.getBoundingClientRect();
      const floor = list && list.bottom > 0 && x + CARD_WIDTH > list.left ? Math.min(h, list.top) : h;
      const y = clamp(f.anchor.y - card.offsetHeight / 2, 76, Math.max(76, floor - card.offsetHeight - 24));
      card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    const run = new Experience({
      canvas: canvasRef.current!,
      map: mapRef.current!,
      sections: () => [...root.querySelectorAll<HTMLElement>('[data-stop]')],
      phoneScreen: () => document.getElementById('owner-screen')?.getBoundingClientRect(),
      onFrame,
    });
    experience.current = run;
    return () => run.destroy();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('locked', exploring);
  }, [exploring]);

  const leaveMap = () => {
    setExploring(false);
    experience.current?.release();
  };

  const worker = workerById(selected);

  return (
    <div ref={rootRef} className={`site ${exploring ? 'exploring' : ''} ${free ? 'free' : ''}`}>
      <nav className="nav">
        <a className="logo" href="#hero">
          <img src="/favicon.svg" alt="" width="30" height="30" />
          OnPlot
        </a>
        <span className="clock" ref={clockRef} aria-hidden="true">
          11:24 AM
        </span>
        <a className="code" href={GITHUB}>
          GitHub
        </a>
      </nav>

      <OwnerBack />
      <div className="map" ref={mapRef}>
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label="Map of five sample building sites. Drag or use the arrow keys to move, plus and minus to zoom, and Enter to open the worker nearest the middle."
        />
      </div>
      <OwnerFront />

      <main>
        <section className="stop hero" id="hero" data-stop>
          <div className="pin">
            <div className="words">
              <h1>Every site. One map.</h1>
              <p>
                Workers check in from their phone when they reach your site. You see who is working, where, and for how
                long.
              </p>
              <Actions />
              <button type="button" className="explore" onClick={() => setExploring(true)}>
                Explore the map
              </button>
            </div>
            <div className="sites" ref={sitesRef}>
              <p>Drag the map, or fly to a site</p>
              {SITES.map((s) => (
                <button key={s.id} type="button" onClick={() => experience.current?.visit(s.id)}>
                  <span>
                    {s.place}
                    <small>{s.work}</small>
                  </span>
                  <b>{workingCount(s.id, OPENING)}</b>
                </button>
              ))}
              <p className="credit">
                Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              </p>
            </div>
          </div>
        </section>

        <Stop id="checkin" title="Check-in only works on site." aside={<WorkerPhone {...arrival} y={ARRIVAL.y} />}>
          <p>
            Ramesh tries from down the road, and his phone tells him how far away he is. Once he’s inside the circle, one
            tap saves the time and the place.
          </p>
        </Stop>

        <Stop id="hours" title="See how long everyone has worked.">
          <p>Open any worker to see when they checked in, where they stood and their hours so far. Click someone else on the map to try it.</p>
          <p className="aside-note">Phones share their location at check-in and check-out only. Nobody is followed in between.</p>
        </Stop>

        <Stop id="review" title="Fake GPS gets flagged.">
          <p>
            If a phone is using a fake location app, the check-in is marked for you to review. Attempts from outside the
            site are listed too, with the distance.
          </p>
        </Stop>

        <Stop
          id="reminder"
          title="Forgot to check out? His phone reminds him."
          aside={
            <div className="notices">
              <div className="notice">
                <img src="/favicon.svg" alt="" width="34" height="34" />
                <p>
                  <strong>Did you check out?</strong>
                  Open OnPlot and tap CHECK OUT before you leave
                </p>
              </div>
              <div className={late ? 'fix shown' : 'fix'}>
                <h3>Missed check-out</h3>
                <dl>
                  <div>
                    <dt>Check-out set to</dt>
                    <dd>7:10 PM</dd>
                  </div>
                  <div>
                    <dt>Reason</dt>
                    <dd>Phone battery died</dd>
                  </div>
                </dl>
                <p>Saved with your name and the time you changed it.</p>
              </div>
            </div>
          }
        >
          <p>
            A reminder arrives at 7 PM. If the day still ends without a check-out, it’s marked as missed, and you set the
            right time yourself.
          </p>
        </Stop>

        <Stop
          id="export"
          title="Payday starts with one download."
          aside={
            <div className="sheet">
              <p>attendance.csv</p>
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {EXPORT_ROWS.map((w) => (
                    <tr key={w.id}>
                      <td>{w.name}</td>
                      <td>{formatTime(w.in)}</td>
                      <td>{formatTime(w.out)}</td>
                      <td>{((w.out - w.in) / 60).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
        >
          <p>Export any dates as a spreadsheet, with each worker’s site, check-in, check-out and hours.</p>
        </Stop>

        <section className="stop finale" id="owner" data-stop>
          <div className="pin">
            <div className="words">
              <h2>All your sites, in your hand.</h2>
              <p>Open the app and know who came to work today. The code is on GitHub, so you can run it on your own server.</p>
              <Actions />
              <p className="credit">
                Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              </p>
            </div>
          </div>
        </section>
      </main>

      {worker ? (
        <aside className="card" ref={cardRef} aria-label={`${worker.name}’s day`}>
          <WorkerCard worker={worker} workedRef={workedRef} onClose={() => experience.current?.select(null)} />
        </aside>
      ) : null}

      {stop !== 'owner' ? (
        <div className="zoom">
          <button type="button" onClick={() => experience.current?.zoom(1.6)} aria-label="Zoom in">
            +
          </button>
          <button type="button" onClick={() => experience.current?.zoom(1 / 1.6)} aria-label="Zoom out">
            −
          </button>
        </div>
      ) : null}
      {exploring || free ? (
        <button type="button" className="button done" onClick={leaveMap}>
          Back to the story
        </button>
      ) : null}
    </div>
  );
}
