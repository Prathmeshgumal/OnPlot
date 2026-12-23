import { Painter, ease, lerp, clamp } from './world/iso';
import { SITES, WORKERS, siteOf } from './world/people';
import { drawFrame } from './world/renderer';
import { drawFigure, type Job } from './world/figure';
import { ARRIVAL } from './world/timeline';
const q = new URLSearchParams(location.search), REAL = q.get('d') === 'r', D = REAL ? 'b' : (q.get('d') ?? 'a'), SC = q.get('s') ?? 'worker', OWN = !['worker', 'login', 'saved', 'refused', 'days', 'me'].includes(SC);
const go = (s: string) => { location.href = `phone.html?d=${REAL ? 'r' : D}&s=${s}`; };
const CITY: Record<string, [string, string]> = { tower: ['Karol Bagh', 'Delhi'], dig: ['Balewadi', 'Pune'], pour: ['Baner', 'Pune'], scaffold: ['Indiranagar', 'Bengaluru'], houses: ['Wai', 'Satara'] };
if (REAL) for (const s of SITES as any[]) [s.place, s.city] = CITY[s.id]!;
if (REAL && SC === 'worker') location.replace(`real-phone.html?p=delhi&nav=1&s=worker&st=${q.get('st') ?? ''}`);
/** The first mockups named one site by hand; here it is in Delhi. */
const rename = () => { if (!REAL) return; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) w.currentNode.nodeValue = w.currentNode.nodeValue!.replace('Hinjewadi', 'Karol Bagh'); };
if (D === 'b') (globalThis as any).SKY = { ground: '#bfe2d2', road: '#ffffff', roof: '#f6fcf8', left: '#a5cfc8', right: '#84b8b4', dusk: 0 };
const AWAY = new Set(['anil', 'gita', 'yusuf', 'leela']);
for (const w of WORKERS as any[]) if (AWAY.has(w.id)) w.in = w.out = 0;
const isIn = (w: any) => !AWAY.has(w.id), IN = WORKERS.filter(isIn).length, ALL = WORKERS.length;
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ic = { e: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9M13 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM5 17a3 3 0 1 0 6 0 3 3 0 0 0-6 0z"/>', a: '<path d="M3 11 12 4l9 7M5 10v10h14V10"/>', b: '<path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4"/>', c: '<path d="M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>', d: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/>' };
const HOME: Record<string, string> = { person: 'people', add: 'people', site: 'sites', record: 'records', fix: 'records' };
const tab = (i: string, t: string, to: string) => `<button data-go="${to}" class="${(HOME[SC] ?? SC) === to ? 'on' : ''}"><svg viewBox="0 0 24 24">${i}</svg>${t}</button>`;
const tabs = `<nav class="tabs">${OWN ? tab(ic.a, 'Today', 'owner') + tab(ic.c, 'People', 'people') + tab(ic.d, 'Sites', 'sites') + tab(ic.b, 'Attendance', 'records') + tab(ic.e, 'Settings', 'settings') : tab(ic.a, 'Today', 'worker') + tab(ic.b, 'My days', 'days') + tab(ic.c, 'Me', 'me')}</nav>`;
const canvas = (c: HTMLCanvasElement, w: number, h: number) => { const r = Math.min(2, devicePixelRatio || 1); c.width = w * r; c.height = h * r; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d')!; g.setTransform(r, 0, 0, r, 0, 0); return g; };
const loop = (f: (t: number) => void) => { let last = 0; const go = (n: number) => { if (n - last > 30) { last = n; f(n / 1000); } requestAnimationFrame(go); }; requestAnimationFrame(go); };
const fig = (g: any, w: any, x: number, y: number, u: number, t: number, job: Job = w.job) => drawFigure(g, x, y, u, { job, face: 1, t: t + w.in * 0.77, hat: w.hat, vest: w.vest, skin: w.skin });
const by = (id: string) => WORKERS.find((w) => w.id === id)!;
const needs = `<button class="row" data-go="record"><canvas data-w="imran"></canvas><span><b>Imran used a fake location</b>Baner, 7:55 this morning</span><em>Check</em></button><button class="row" data-go="fix"><canvas data-w="joseph"></canvas><span><b>Joseph didn't check out</b>Hinjewadi, yesterday</span><em>Fix</em></button>`;
const faces = () => document.querySelectorAll<HTMLCanvasElement>('canvas[data-w]').forEach((c) => { const g = canvas(c, 46, 58), w = by(c.dataset.w!); fig(g, w, 23, 55, 5.4, 1, 'phone'); });
let sel = 'dig';
const siteCount = (id: string) => WORKERS.filter((w) => w.site === id && isIn(w)).length, siteAll = (id: string) => WORKERS.filter((w) => w.site === id).length;

if (SC === 'owner') owner(); else if (SC === 'worker') { if (!REAL) worker(); } else import('./screens').then((m) => m.show(SC, { D, canvas, loop, by, tabs, isIn, siteAll, siteCount, calm, go, REAL, rename }));
if (SC === 'owner' || SC === 'worker') document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go!)));

function owner() {
  if (D === 'a') {
    document.body.innerHTML = `<div class="scr a own"><canvas id="map"></canvas><div class="top"><h1>${IN} of ${ALL}<br>are at work</h1><p>Tuesday, 11:24</p></div><div class="low"><div class="sites">${SITES.map((s) => `<button data-s="${s.id}">${s.place} ${siteCount(s.id)}</button>`).join('')}</div><h2>Needs you</h2>${needs}</div>${tabs}</div>`;
    const g = canvas($('#map') as any, 390, 600), p = new Painter(g), S = 3.1;
    const at = (id: string) => { const s = SITES.find((k) => k.id === id)!; return { x: s.x - 6, y: s.y - 6 }; };
    let cam = at(sel), from = cam, to = cam, t0 = -9;
    const mark = () => document.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === sel)); mark();
    document.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => (b.onclick = () => { sel = b.dataset.s!; from = cam; to = at(sel); t0 = performance.now() / 1000; mark(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }));
    loop((t) => { const k = ease(clamp((t - t0) / (calm ? 0.01 : 1.1))); cam = { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) }; map(p, { ...cam, s: S - Math.sin(k * Math.PI) * 1.1, ax: 195, ay: 330 }, 600, t, 684, null); });
  } else if (D === 'b') {
    document.body.innerHTML = `<div class="scr b own"><div class="pad"><h1>${IN} of ${ALL} people<br>are at work</h1>${REAL ? '<p class="fin">1 finished, 3 not in yet</p>' : ''}<div class="need"><h2>Needs you</h2>${needs}</div>${REAL ? '<section id="om"></section><h2 class="rh">Site by site</h2>' : ''}${SITES.map((s) => `<button class="site" data-site="${s.id}"><div><b>${s.place}${REAL ? `, ${(s as any).city}` : ''}</b><span>${siteCount(s.id) === siteAll(s.id) ? 'Everyone is in' : REAL && s.id === 'pour' ? '1 finished' : `${siteAll(s.id) - siteCount(s.id)} not in yet`}</span></div><canvas data-c="${s.id}"></canvas></button>`).join('')}</div>${tabs}</div>`;
    if (REAL) import('./owner-map').then((m) => m.ownerMap($('#om'), isIn));
    const cs = [...document.querySelectorAll<HTMLCanvasElement>('[data-c]')].map((c) => ({ g: canvas(c, 346, 74), id: c.dataset.c! }));
    loop((t) => cs.forEach(({ g, id }) => { g.clearRect(0, 0, 346, 74); g.fillStyle = '#a9d8c1'; g.beginPath(); g.roundRect(0, 62, 346, 9, 5); g.fill(); crowd(g, id, 24, 65, 48, 5.6, t, '#b9cfc8'); }));
  } else {
    const cols = ['#0f7a45', '#23407a', '#5b2a72', '#0c5f6b', '#8c2f4d'];
    document.body.innerHTML = `<div class="scr c own"><div class="top" style="z-index:2"><h1 class="big" style="margin:0">${IN} of ${ALL}<br>at work</h1></div>${SITES.map((s, i) => `<button class="band" data-b="${i}" style="background:${cols[i]}"><span class="n"><span>${s.place}</span><span>${siteCount(s.id)}${siteCount(s.id) < siteAll(s.id) ? `/${siteAll(s.id)}` : ''}</span></span><p>${s.name}</p><canvas></canvas></button>`).join('')}<div class="band" id="nd" style="background:#c9430f;top:198px;height:166px"><div style="font-size:18px;font-weight:700">Needs you</div>${needs}</div>${tabs}</div>`;
    let open = 1; const bs = [...document.querySelectorAll<HTMLElement>('[data-b]')]; const gs = bs.map((b) => canvas(b.querySelector('canvas')!, 390, 84));
    const lay = () => { let y = 364; bs.forEach((b, i) => { const h = i === open ? 166 : 59; b.style.top = y + 'px'; b.style.height = h + 'px'; b.classList.toggle('open', i === open); y += h; }); }; lay();
    $('#nd').style.height = '170px'; $('.top').style.top = '50px';
    bs.forEach((b, i) => (b.onclick = () => { open = i; lay(); }));
    loop((t) => gs.forEach((g, i) => { g.clearRect(0, 0, 390, 84); if (i === open) { g.fillStyle = '#0003'; g.fillRect(0, 74, 390, 10); crowd(g, SITES[i]!.id, 36, 76, 52, 7, t, '#ffffff4d'); } }));
  }
  faces(); rename();
}
function crowd(g: any, id: string, x: number, y: number, gap: number, u: number, t: number, ghost: string) {
  WORKERS.filter((w) => w.site === id).sort((a, b) => +isIn(b) - +isIn(a)).forEach((w, i) => {
    if (isIn(w)) return fig(g, w, x + i * gap, y, u, calm ? 1 : t, w.job === 'carry' ? 'signal' : w.job);
    g.fillStyle = ghost; g.beginPath(); g.arc(x + i * gap, y - u * 7.6, u * 1.25, 0, 7); g.fill(); g.beginPath(); g.roundRect(x + i * gap - u * 1.25, y - u * 6.1, u * 2.5, u * 6.1, u * 1.1); g.fill();
  });
}
function map(p: Painter, view: any, h: number, t: number, minutes: number, arrival: any) {
  drawFrame(p, { view, screen: { w: 390, h, mobile: true }, t: calm ? 3 : t, minutes, selected: arrival ? ARRIVAL.id : null, hovered: null, arrival, shade: 0, siteLabels: false, flat: 0, crop: { x: 0, y: 0, w: 390, h }, mode: 'live' });
}
function worker() {
  let st: 'far' | 'ready' | 'work' | 'done' = 'far', x = ARRIVAL.from as number, start = 0, since = 0, begin = q.get('st'), dist = -1, mins = 0;
  const me = by('ramesh'), H = D === 'b' ? 500 : 640;
  const hello = `<h1>Namaste, Ramesh</h1><p>Plot 7, Hinjewadi</p>`;
  if (D === 'a') document.body.innerHTML = `<div class="scr a"><canvas id="map"></canvas><div class="top">${hello}</div><div class="low"><div class="big" id="m"></div><p class="sub" id="u"></p><button class="act" id="go"></button></div>${tabs}</div>`;
  if (D === 'b') document.body.innerHTML = `<div class="scr b"><div class="win"><canvas id="map" style="position:static"></canvas></div><div class="top">${hello}</div><button class="disc" id="go"></button><div class="low"><div class="big" id="m"></div><p class="sub" id="u"></p><button class="act" id="out" hidden>Check out</button></div>${tabs}</div>`;
  if (D === 'c') document.body.innerHTML = `<div class="scr c"><div class="floor"></div><canvas id="fig"></canvas><div class="top"><p>Plot 7, Hinjewadi</p><div class="big" id="m"></div><p class="sub" id="u"></p></div><button class="act" id="go"></button>${tabs}</div>`;
  const hm = () => `${Math.floor(mins / 60)}h ${String(Math.floor(mins % 60)).padStart(2, '0')}m`;
  const set = (m: string, u: string, go: string, cls: string, off = false) => { $('#m').textContent = m; $('#u').textContent = u; const b = $('#go') as HTMLButtonElement; if (D !== 'b' || !['work', 'done'].includes(st)) b.textContent = go; b.className = (D === 'b' ? 'disc ' : 'act ') + cls; b.disabled = off; };
  const paint = () => {
    const c = $('.scr'); if (D === 'c') c.className = `scr c ${st}`;
    $('#m').classList.toggle('t', D !== 'b' && (st === 'work' || st === 'done'));
    if (st === 'far') set(D === 'c' ? `${dist} m to go` : `${dist} m to your site`, 'Walk in and the button turns on', D === 'b' ? 'Not yet' : 'Check in', '', true);
    if (st === 'ready') set(D === 'c' ? "You're here" : "You're at your site", 'Tap to start your day', 'Check in', 'go');
    if (st === 'work') { set(D === 'b' ? "You're at work" : hm(), 'Since 8:02. We remind you at 7 PM.', 'Check out', D === 'b' ? 'on' : 'out', D === 'b'); }
    if (st === 'done') { set(D === 'b' ? 'Done for today' : hm(), 'Done for today, 8:02 to 5:41', 'See my days', D === 'b' ? 'on' : '', D === 'b'); }
    if (D === 'b') { const w = st === 'work' || st === 'done'; if (w) $('#go').innerHTML = `${hm()}<small>today</small>`; $('#out').hidden = st !== 'work'; }
  };
  const now = () => performance.now() / 1000;
  const out = () => { st = 'done'; mins = 579; paint(); };
  $('#go').onclick = () => { if (st === 'ready') go('saved'); else if (st === 'work') out(); else if (st === 'done') go('days'); };
  if (D === 'b') $('#out').onclick = out;
  let g: any, p: Painter;
  if (D === 'c') g = canvas($('#fig') as any, 390, 400); else p = new Painter(canvas($('#map') as any, 390, H));
  loop((t) => {
    if (!start) { start = begin ? t - 99 : t; if (begin === 'work') { st = 'work'; since = t; paint(); } }
    const k = clamp((t - start - 2) / 5); x = lerp(ARRIVAL.from, ARRIVAL.to, k);
    const left = Math.max(0, Math.ceil(Math.hypot(x, ARRIVAL.y) - 46));
    if (st === 'far' && left !== dist) { dist = left; if (!left) st = 'ready'; paint(); }
    if (st === 'work') { const m = 206 * ease(clamp((t - since - 0.7) / 2.4)); if (Math.floor(m) !== Math.floor(mins)) { mins = m; paint(); } }
    const site = siteOf(me), walking = k > 0 && k < 1;
    if (D === 'c') { g.clearRect(0, 0, 390, 400); const cx = lerp(60, 195, k); g.strokeStyle = st === 'far' ? '#ffffff80' : '#fff'; g.lineWidth = 5; g.setLineDash([18, 13]); g.lineDashOffset = -t * 18; g.beginPath(); g.ellipse(195, 352, 150, 38, 0, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = '#0004'; g.beginPath(); g.ellipse(cx, 354, 66, 15, 0, 0, 7); g.fill(); fig(g, me, cx, 352, 28, t, walking ? 'walk' : st === 'work' ? 'dig' : st === 'done' ? 'signal' : 'phone'); return; }
    map(p!, { x: site.x + 37, y: site.y + 9, s: D === 'b' ? 4.3 : 5, ax: 195, ay: D === 'b' ? 336 : 412 }, H, t, 684, { x, walking, checkedIn: st === 'work' || st === 'done', step: 'home' });
  });
}
