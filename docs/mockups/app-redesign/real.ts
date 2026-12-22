import { clamp, ease, lerp } from './world/iso';
import { SITES, WORKERS } from './world/people';
import { realMap } from './rmap';
const q = new URLSearchParams(location.search);
const PLACES: Record<string, any> = {
  pune: { at: [73.77725, 18.5696], site: 'Balewadi site', place: 'Pune', kind: 'dig', name: 'Ramesh' },
  delhi: { at: [77.19265, 28.65461], site: 'Karol Bagh site', place: 'Delhi', kind: 'tower', name: 'Suresh' },
  town: { at: [73.89072, 17.95553], site: 'Wai site', place: 'Satara district', kind: 'houses', name: 'Pooja' },
};
const P = PLACES[q.get('p') ?? 'pune'], at: [number, number] = q.get('ll') ? (q.get('ll')!.split(',').map(Number) as any) : P.at;
const W = 390, H = 520;
const $ = (s: string) => document.querySelector(s) as any;
document.body.innerHTML = `<div class="scr b real"><div class="win"><div id="ml"></div></div><div class="top"><h1>Namaste, ${P.name}</h1><p>${P.site}, ${P.place}</p></div><div class="osm">© OpenStreetMap, Overture</div><button class="disc" id="go"></button><div class="low"><div class="big" id="m"></div><p class="sub" id="u"></p><button class="act" id="out" hidden>Check out</button></div><nav class="tabs"><button class="on"><svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7M5 10v10h14V10"/></svg>Today</button><button><svg viewBox="0 0 24 24"><path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4"/></svg>My days</button><button><svg viewBox="0 0 24 24"><path d="M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/></svg>Me</button></nav></div>`;
const NAV = !!q.get('nav'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (NAV) { P.name = 'Ramesh'; $('h1').textContent = 'Namaste, Ramesh'; ['worker', 'days', 'me'].forEach((s, i) => { const b = document.querySelectorAll<HTMLElement>('.tabs button')[i]!; b.dataset.go = s; b.onclick = () => (location.href = `phone.html?d=r&s=${s}`); }); }
const R = SITES.find((s) => s.id === P.kind)!.r, me = WORKERS.find((w) => w.name === P.name) ?? WORKERS[0]!;
let known = new Map<string, any>();
const FROM = R + 38, TO = R - 14;
let dir = 0.2;
/** Walk in from whichever side in front has the fewest buildings in the way. */
function aim() { let best = 1e9; for (let a = -0.5; a <= 2.1; a += 0.1) { let hit = Math.abs(a - 0.5) * 0.4; for (let d = TO; d <= FROM + 6; d += 4) for (const f of known.values()) { const e = Math.hypot(f.properties.x - Math.cos(a) * d, f.properties.y + Math.sin(a) * d); if (f.properties.d > R + 2 && e < 13) hit += 1; } if (hit < best) { best = hit; dir = a; } } }
let st = 'far', start = 0, since = 0, mins = 0, dist = -1;
const hm = () => `${Math.floor(mins / 60)}h ${String(Math.floor(mins % 60)).padStart(2, '0')}m`;
const paint = () => {
  const T: any = { far: [`${dist} m to your site`, 'Walk in and the button turns on', 'Not yet', ''], ready: ["You're at your site", 'Tap to start your day', 'Check in', 'go'], work: ["You're at work", 'Since 8:02. We remind you at 7 PM.', `${hm()}<small>today</small>`, 'on'], done: ['Done for today', '8:02 to 5:41', `${hm()}<small>today</small>`, 'on'] };
  const [a, b, d, k] = T[st]; $('#m').textContent = a; $('#u').textContent = b; $('#go').innerHTML = d; $('#go').className = 'disc ' + k; $('#go').disabled = st !== 'ready'; $('#out').hidden = st !== 'work';
};
$('#go').onclick = () => { if (NAV) return void (location.href = 'phone.html?d=r&s=saved'); st = 'work'; since = performance.now() / 1000; paint(); }; $('#out').onclick = () => { st = 'done'; mins = 579; paint(); };
paint();
if (q.get('st') === 'work') { st = 'work'; }
realMap($('#ml'), { at, kind: P.kind, w: W, h: H, pad: { top: 60, bottom: 90 }, skip: me.id, ready: (k: any) => { known = k; aim(); start = performance.now() / 1000; if (st === 'work') { since = start; start -= 99; } }, extra: (t: number, person: any, s: number) => {
  const k = clamp((t - start - 2.5) / 5.5), x = calm ? (k > 0 ? TO : FROM) : lerp(FROM, TO, k), away = Math.max(0, Math.ceil(x - R));
  if (st === 'far' && away !== dist) { dist = away; if (!away) st = 'ready'; paint(); }
  if (st === 'work') { const m = 206 * ease(clamp((t - since - 0.4) / 2.2)); if (Math.floor(m) !== Math.floor(mins) || !mins) { mins = m; paint(); } }
  person(me, Math.cos(dir) * x, Math.sin(dir) * x, 0, k > 0 && k < 1 ? 'walk' : 'phone', Math.cos(dir) > Math.sin(dir) ? -1 : 1, st === 'far' ? '#d92d20' : st === 'ready' ? '#fff' : '#12a558', Math.max(3.2, s * 1.5), 999);
} });
