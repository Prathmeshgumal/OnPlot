import { useEffect, useRef, useState, type ReactNode } from 'react';
import { WorkerPhone } from './components/AppScreens';
import { OwnerBack, OwnerFront } from './components/Owner';
import { WorkerCard } from './components/WorkerCard';
import { clamp } from '@onplot/drawings';
import { Experience, type FrameInfo } from './world/experience';
import { formatTime, formatWorked, SITES, workerById, workingCount } from './world/people';
import { ARRIVAL, OPENING, STOPS, type PhoneStep, type StopId } from './world/timeline';

const GITHUB = 'https://github.com/Prathmeshgumal/OnPlot';

function GitHubMark() {
  return (
    <svg viewBox="0 0 438.549 438.549" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M409.132 114.573c-19.608-33.596-46.205-60.194-79.798-79.8-33.598-19.607-70.277-29.408-110.063-29.408-39.781 0-76.472 9.804-110.063 29.408-33.596 19.605-60.192 46.204-79.8 79.8C9.803 148.168 0 184.854 0 224.63c0 47.78 13.94 90.745 41.827 128.906 27.884 38.164 63.906 64.572 108.063 79.227 5.14.954 8.945.283 11.419-1.996 2.475-2.282 3.711-5.14 3.711-8.562 0-.571-.049-5.708-.144-15.417a2549.81 2549.81 0 01-.144-25.406l-6.567 1.136c-4.187.767-9.469 1.092-15.846 1-6.374-.089-12.991-.757-19.842-1.999-6.854-1.231-13.229-4.086-19.13-8.559-5.898-4.473-10.085-10.328-12.56-17.556l-2.855-6.57c-1.903-4.374-4.899-9.233-8.992-14.559-4.093-5.331-8.232-8.945-12.419-10.848l-1.999-1.431c-1.332-.951-2.568-2.098-3.711-3.429-1.142-1.331-1.997-2.663-2.568-3.997-.572-1.335-.098-2.43 1.427-3.289 1.525-.859 4.281-1.276 8.28-1.276l5.708.853c3.807.763 8.516 3.042 14.133 6.851 5.614 3.806 10.229 8.754 13.846 14.842 4.38 7.806 9.657 13.754 15.846 17.847 6.184 4.093 12.419 6.136 18.699 6.136 6.28 0 11.704-.476 16.274-1.423 4.565-.952 8.848-2.383 12.847-4.285 1.713-12.758 6.377-22.559 13.988-29.41-10.848-1.14-20.601-2.857-29.264-5.14-8.658-2.286-17.605-5.996-26.835-11.14-9.235-5.137-16.896-11.516-22.985-19.126-6.09-7.614-11.088-17.61-14.987-29.979-3.901-12.374-5.852-26.648-5.852-42.826 0-23.035 7.52-42.637 22.557-58.817-7.044-17.318-6.379-36.732 1.997-58.24 5.52-1.715 13.706-.428 24.554 3.853 10.85 4.283 18.794 7.952 23.84 10.994 5.046 3.041 9.089 5.618 12.135 7.708 17.705-4.947 35.976-7.421 54.818-7.421s37.117 2.474 54.823 7.421l10.849-6.849c7.419-4.57 16.18-8.758 26.262-12.565 10.088-3.805 17.802-4.853 23.134-3.138 8.562 21.509 9.325 40.922 2.279 58.24 15.036 16.18 22.559 35.787 22.559 58.817 0 16.178-1.958 30.497-5.853 42.966-3.9 12.471-8.941 22.457-15.125 29.979-6.191 7.521-13.901 13.85-23.131 18.986-9.232 5.14-18.182 8.85-26.84 11.136-8.662 2.286-18.415 4.004-29.263 5.146 9.894 8.562 14.842 22.077 14.842 40.539v60.237c0 3.422 1.19 6.279 3.572 8.562 2.379 2.279 6.136 2.95 11.276 1.995 44.163-14.653 80.185-41.062 108.068-79.226 27.88-38.161 41.825-81.126 41.825-128.906-.01-39.771-9.818-76.454-29.414-110.049z" />
    </svg>
  );
}
/** The contact form lives on the maker's own site, next to their other work. */
const CONTACT = 'https://prathmeshgumal.vercel.app/#contact';
const CARD_WIDTH = 296;

function Actions() {
  return (
    <div className="actions">
      <a className="button" href={CONTACT}>
        Get in touch
      </a>
      <a className="button quiet" href={GITHUB}>
        Host it yourself
      </a>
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

/** Every answer here must match what the app really does today, including the parts it can't do yet. */
const QUESTIONS: [question: string, answer: string][] = [
  [
    'What does it cost?',
    'There is no fixed price yet. Get in touch, tell me how many sites and workers you have, and we’ll agree on one. Or a developer can set it up on your own server from the code on GitHub.',
  ],
  [
    'Are workers followed all day?',
    'No. Their location is sent when they tap check in or check out, and not in between. The app can’t read it while it is closed.',
  ],
  [
    'What if the site has no internet?',
    'The check-in is not saved, and the phone says so. The worker tries again once there is signal. Saving it for later doesn’t work yet.',
  ],
  ['Which phones does it work on?', 'Android 10 or newer. There is no iPhone app. Owners can also use the dashboard in a web browser.'],
  [
    'Can someone check in for a friend?',
    'It is harder, not impossible. Each worker has their own PIN, and you can see which phones they have used. There is no photo or fingerprint check, so a friend who has the PIN and is standing on the site could do it.',
  ],
  ['Is it in Hindi or Marathi?', 'Not yet. The app is in English for now, and both are planned.'],
];

function Questions() {
  return (
    <section className="questions" aria-labelledby="questions">
      <h2 id="questions">What you’d ask before trusting it</h2>
      <dl>
        {QUESTIONS.map(([question, answer]) => (
          <div key={question}>
            <dt>{question}</dt>
            <dd>{answer}</dd>
          </div>
        ))}
      </dl>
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
    // The crane and clouds rest once the questions have slid over them
    const questions = new IntersectionObserver(([entry]) => root.toggleAttribute('data-asked', entry!.isIntersecting), {
      rootMargin: '0px 0px -90% 0px',
    });
    questions.observe(root.querySelector('.questions')!);
    return () => {
      questions.disconnect();
      run.destroy();
    };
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
          <GitHubMark />
          <span>GitHub</span>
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
              <h1>Stop calling every site to ask who came</h1>
              <p>
                Workers check in on their own phone, and only when they are standing on your site. You open one map and
                see who is working.
              </p>
              <Actions />
              <button type="button" className="explore" onClick={() => setExploring(true)}>
                Explore the map
              </button>
            </div>
            <div className="sites" ref={sitesRef}>
              <p>This is the real Balewadi, in Pune. Drag it around, or pick a site.</p>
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
                The sites and workers are made up. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              </p>
            </div>
          </div>
        </section>

        <Stop id="checkin" title="Checking in from the road doesn’t count" aside={<WorkerPhone {...arrival} y={ARRIVAL.y} />}>
          <p>
            Ramesh taps before he reaches the site. The app refuses, and tells him how far he still has to walk. Inside the
            circle, the same tap saves the time and the place.
          </p>
        </Stop>

        <Stop id="hours" title="No register to fill in from memory">
          <p>Sunita checked in at 7:58 and her hours have been counting since. Pick anyone else on the map to see theirs.</p>
          <p>Phones share their location only when someone checks in or out. Nobody is followed in between.</p>
        </Stop>

        <Stop id="review" title="Fake locations are marked for you">
          <p>
            Imran’s phone was running a fake location app. His check-in is saved, but it waits for you to look at it. You
            also see who tried from outside the site, and how far away they were.
          </p>
        </Stop>

        <Stop
          id="reminder"
          title="Someone will forget to check out"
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
            At 7 PM the phone reminds anyone still checked in. If they miss that too, you set the time yourself and write
            down why.
          </p>
        </Stop>

        <Stop
          id="export"
          title="Fewer arguments on salary day"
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
          <p>
            Download any dates as a spreadsheet: who came, when they came and left, and their hours. If someone disagrees,
            you are both looking at the same record.
          </p>
        </Stop>

        <section className="stop finale" id="owner" data-stop data-covered>
          <div className="pin">
            <div className="words">
              <h2>Know who came before your first call</h2>
              <p>
                Want it for your sites? I’m Prathmesh, and I built OnPlot. I can set it up and run it for you, or you can
                host it yourself.
              </p>
              <Actions />
              <p className="credit">
                The map is the real Balewadi, but the sites and workers are made up. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              </p>
            </div>
          </div>
        </section>
      </main>

      <Questions />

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
