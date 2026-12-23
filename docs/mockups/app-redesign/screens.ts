import { Painter } from './world/iso';
import { SITES, WORKERS, siteOf } from './world/people';
import { drawFrame } from './world/renderer';
import { drawFigure } from './world/figure';
import { ARRIVAL } from './world/timeline';
export function show(S: string, h: any) {
  const { D, canvas, loop, by, tabs, isIn, siteAll, siteCount, calm, go, REAL, rename } = h, q = new URLSearchParams(location.search);
  const $ = (s: string) => document.querySelector(s) as any, $$ = (s: string) => [...document.querySelectorAll(s)] as any[];
  const bust = (id: string, big = '') => `<canvas class="bust ${big}" data-f="${id}"></canvas>`;
  const back = (to: string, t: string) => `<header class="bk"><button data-go="${to}" aria-label="Back"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button><b>${t}</b></header>`;
  const field = (l: string, v: string, x = '') => `<label class="fd"><span>${l}</span><input value="${v}" ${x}></label>`;
  const page = (cls: string, body: string, nav = tabs, foot = '') => { document.body.innerHTML = `<div class="scr ${D} s2 ${cls}"><div class="pad ${nav ? '' : 'nonav'} ${foot ? 'hasfoot' : ''}">${body}</div>${foot ? `<div class="foot ${nav ? '' : 'nonav'}">${foot}</div>` : ''}${nav}</div>`; };
  const title = (t: string, r = '', sub = '') => `<div class="hd"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${r}</div>`;
  const plus = (to: string, t: string) => `<button class="add" data-go="${to}">${t}</button>`;
  const scene = (c: any, site: string, w: number, ht: number, s: number, o: any = {}) => { const p = new Painter(canvas(c, w, ht)), k = SITES.find((z) => z.id === site)!; return (t = 3) => drawFrame(p, { view: { x: k.x + (o.dx ?? 0), y: k.y + (o.dy ?? 0), s, ax: w / 2, ay: ht * (o.ay ?? 0.6) }, screen: { w, h: ht, mobile: true }, t, minutes: 684, selected: o.sel ?? null, hovered: null, arrival: o.arrival ?? null, shade: 0, siteLabels: false, flat: o.flat ?? 0, crop: { x: 0, y: 0, w, h: ht }, mode: 'live' }); };
  const figure = (c: any, id: string, w: number, ht: number, u: number, job: any, x = w / 2) => { const g = canvas(c, w, ht), k = by(id); return (t: number) => { g.clearRect(0, 0, w, ht); g.fillStyle = '#0003'; g.beginPath(); g.ellipse(x, ht - u * 0.5, u * 2.4, u * 0.55, 0, 0, 7); g.fill(); drawFigure(g, x, ht - u * 0.6, u, { job, face: 1, t: calm ? 1 : t, hat: k.hat, vest: k.vest, skin: k.skin }); }; };
  const real = (box: any, o: any) => import('./rmap').then((m) => m.realMap(box, { at: m.SPOTS[o.kind]!.at, move: true, ...o }));
  const osm = '<div class="osm">© OpenStreetMap, Overture</div>';
  const code = (i: number) => `OP-${String(i + 1).padStart(3, '0')}`;

  if (S === 'login') {
    document.body.innerHTML = `<div class="scr ${D} s2 login"><div class="art"><canvas id="art"></canvas></div><div class="lg"><h1>OnPlot</h1><p>Log in with your phone number and PIN</p>${field('Phone number', '90000 00001', 'inputmode="tel"')}<div class="pin" aria-label="PIN">${'<i></i>'.repeat(6)}</div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '<'].map((k) => (k === '' ? '<span></span>' : `<button data-k="${k}">${k === '<' ? 'Clear' : k}</button>`)).join('')}</div><button class="ln" data-go="owner">I'm the owner</button></div></div>`;
    let n = 3; const dots = () => $$('.pin i').forEach((e, i) => e.classList.toggle('on', i < n)); dots();
    $$('[data-k]').forEach((b) => (b.onclick = () => { n = b.dataset.k === '<' ? 0 : n + 1; dots(); if (n >= 6) setTimeout(() => go('worker'), 250); }));
    if (REAL) $('.art').innerHTML = `<img src="/real/login.png" alt="">${osm}`; else if (D === 'c') loop(figure($('#art'), 'ramesh', 390, 236, 23, 'signal')); else loop(scene($('#art'), 'dig', 390, 270, 2.9, { ay: 0.55 }));
  }
  if (S === 'saved' || S === 'refused') {
    const ok = S === 'saved';
    document.body.innerHTML = `<div class="scr ${D} s2 res ${S}"><canvas id="art"></canvas><div class="rs"><h1>${ok ? "You're checked in" : "You're 23 m away from your site"}</h1>${ok ? '<div class="huge t">8:02</div><p>Plot 7, Hinjewadi. Have a good day.</p>' : '<p>Nothing was saved. Walk inside the circle and try again.</p>'}<button class="act go" data-go="${ok ? 'worker&st=work' : 'worker'}">${ok ? 'Done' : 'Try again'}</button>${ok ? '' : '<button class="ln" data-go="worker">Close</button>'}</div></div>`;
    if (D === 'c' || ok) { const f = figure($('#art'), 'ramesh', 390, 440, ok ? (D === 'c' ? 30 : 34) : 28, ok ? 'signal' : 'phone', ok ? 195 : 92), g = $('#art').getContext('2d'); loop((t: number) => { f(t); g.save(); g.globalCompositeOperation = 'destination-over'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([18, 13]); g.lineDashOffset = -t * 18; g.beginPath(); g.ellipse(ok ? 195 : 330, 418, ok ? 158 : 150, ok ? 17 : 17, 0, 0, 7); g.stroke(); g.restore(); }); }
    else if (REAL) { $('#art').outerHTML = '<div id="art" class="rmp"></div>'; $('.res').insertAdjacentHTML('beforeend', osm); real($('#art'), { kind: 'tower', w: 390, h: 480, zoom: 17.7, pad: { top: 30, bottom: 110, right: 40 }, skip: 'ramesh', extra: (_t: number, person: any, s: number) => person(by('ramesh'), 46, 50, 0, 'phone', -1, '#d92d20', Math.max(3.4, s * 1.6), 999) }); }
    else loop(scene($('#art'), 'tower', 390, 470, 5.4, { dx: 50, dy: 11, ay: 0.66, arrival: { x: ARRIVAL.from, walking: false, checkedIn: false, step: 'refused' }, sel: ARRIVAL.id }));
  }
  if (S === 'days') {
    // 22 December 2026 is a Tuesday, so the month starts on a Tuesday too
    const M: Record<number, [string, number, string]> = {}; const H = [9.6, 9.3, 9.7, 8.9, 9.5, 0, 9.4, 9.8, 6.1, 9.6, 9.2, 0, 9.5, 9.6, 8.7, 9.4, 5.2, 9.6, 9.5, 9.6];
    let j = 0; for (let d = 1; d < 22; d++) { if ((d + 1) % 7 === 0) continue; const x = H[j++]!; M[d] = d === 11 ? ['miss', 10, '8:05, no check-out'] : x ? ['ok', x, `8:0${d % 7} to ${Math.floor(8 + x) - 12}:${String(Math.round((x % 1) * 60 + (d % 7)) % 60).padStart(2, '0')}`] : ['off', 0, "You weren't at work"]; }
    M[22] = ['now', 3.4, 'At work since 8:02'];
    const cells = Object.values(M), hrs = Math.round(cells.reduce((a, c) => a + (c[0] === 'ok' ? c[1] : 0), 0)), days = cells.filter((c) => c[0] !== 'off').length;
    page('days', `<div class="mon"><button aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button><b>December</b><button aria-label="Next month" disabled><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></div><div class="huge t">${hrs} hours</div><p class="lead">${days} days at work, ${cells.filter((c) => c[0] === 'off').length} off, 1 without a check-out</p><div class="cal">${'MTWTFSS'.split('').map((c) => `<small>${c}</small>`).join('')}<span></span>${Array.from({ length: 31 }, (_, i) => { const d = i + 1, c = M[d]; return c ? `<button data-n="${d}" class="${c[0]}" style="--h:${Math.round((c[1] / 10) * 100)}%"><i></i><b>${d}</b></button>` : `<button class="nil" disabled><b>${d}</b></button>`; }).join('')}</div><div class="day" id="day"></div><p class="hint">The fuller the box, the longer the day.</p>`);
    const pick = (d: number) => { $$('.cal button').forEach((b) => b.classList.toggle('sel', +b.dataset.n === d)); const c = M[d]!; const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][(d + 1) % 7]; $('#day').innerHTML = `<div><b>${d === 22 ? 'Today' : `${wd} ${d}`}</b><span>${c[2]}</span></div>${c[0] === 'ok' || c[0] === 'now' ? `<strong class="t">${Math.floor(c[1])}h ${String(Math.round((c[1] % 1) * 60)).padStart(2, '0')}m</strong>` : ''}`; };
    $$('.cal [data-n]').forEach((b) => (b.onclick = () => pick(+b.dataset.n))); pick(21);
  }
  if (S === 'me') {
    page('me', `<canvas id="art"></canvas><h1>Ramesh</h1><p class="lead">Site worker</p><dl><div><dt>Phone</dt><dd>90000 00001</dd></div><div><dt>Site</dt><dd>Plot 7, Hinjewadi</dd></div><div><dt>Joined</dt><dd>2 March 2026</dd></div></dl>`, tabs, '<button class="act quiet" data-go="login">Log out</button>');
    loop(figure($('#art'), 'ramesh', 342, 300, 29, 'phone'));
  }
  const people = ['ramesh', 'imran', 'sunita', 'anil', 'kiran', 'meena', 'gita', 'joseph', 'asha', 'deepak'];
  if (S === 'people') {
    const row = (id: string, i: number) => { const w = by(id), lock = id === 'kiran'; return `<button class="row li" data-go="person&w=${id}" data-name="${w.name.toLowerCase()}">${bust(id)}<span><b>${w.name}</b>${w.role}, ${siteOf(w).place}</span><em class="${lock ? 'bad' : isIn(w) ? 'in' : ''}">${lock ? 'Locked' : isIn(w) ? 'At work' : REAL && id === 'gita' ? 'Finished' : 'Not in'}</em></button>`; };
    page('people', `${title('30 people', plus('add', 'Add'))}<label class="find"><svg viewBox="0 0 24 24"><path d="M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z"/></svg><input placeholder="Name, phone or code"></label><div class="chips"><button class="on">Active 30</button><button>Inactive 4</button></div>${people.map(row).join('')}`);
    $('.find input').oninput = (e: any) => $$('.li').forEach((r) => (r.hidden = !r.dataset.name.includes(e.target.value.toLowerCase())));
  }
  if (S === 'person') {
    const w = by(q.get('w') ?? 'sunita'), i = WORKERS.indexOf(w);
    page('person', `${back('people', 'People')}<div class="who"><canvas id="art"></canvas><div><h1>${w.name}</h1><p>${w.role}<br>${siteOf(w).name}, ${siteOf(w).place}</p><p class="tag">${isIn(w) ? `At work since ${Math.floor(w.in / 60)}:${String(w.in % 60).padStart(2, '0')}` : 'Not in yet today'}</p></div></div><h2>Last days</h2><div class="bars">${[9.6, 9.3, 0, 9.7, 8.8, 6, 9.5, 9.4, 9.7, 3.4].map((x, k) => `<span><i style="height:${Math.max(4, x * 9)}px" class="${k === 9 ? 'now' : x ? '' : 'none'}"></i><small>${['11', '12', '14', '15', '16', '17', '18', '19', '21', '22'][k]}</small></span>`).join('')}</div><button class="ln l" data-go="records">See all attendance</button><h2>Details</h2>${field('Full name', w.name)}${field('Phone number', `90000 000${String(i + 1).padStart(2, '0')}`)}${field('Employee code', code(i))}${field('Site', `${siteOf(w).name}, ${siteOf(w).place}`)}<h2>Phone and PIN</h2><p class="lead">Uses one phone, last opened today at 7:58.</p><button class="act quiet" data-go="pin&w=${w.id}">Reset PIN</button><button class="act quiet">Log out everywhere</button><button class="ln bad">Deactivate ${w.name}</button>`);
    loop(figure($('#art'), w.id, 128, 176, 16, w.job === 'carry' ? 'signal' : w.job));
  }
  if (S === 'add') page('newp', `${back('people', 'People')}${title('New person')}${field('Full name', '', 'placeholder="Savita"')}${field('Phone number', '', 'placeholder="10 digits" inputmode="tel"')}<p class="hint">They log in with this number.</p>${field('Employee code, if you use one', '')}<div class="fd"><span>Site</span></div><div class="chips wrap">${SITES.map((s, i) => `<button class="${i === 1 ? 'on' : ''}">${s.place}</button>`).join('')}<button>No site yet</button></div>`, tabs, '<button class="act go" data-go="pin&w=savita">Add and get a PIN</button>');
  if (S === 'pin') {
    const id = q.get('w') ?? 'savita', nm = id === 'savita' ? 'Savita' : by(id).name;
    page('pinp', `<canvas id="art"></canvas><h1>Tell ${nm} this PIN</h1><div class="huge t six">${'482916'.split('').map((n) => `<b>${n}</b>`).join('')}</div><p class="lead">It's shown only once. If it gets lost, you can make a new one.</p>`, '', '<button class="act go" data-go="people">Done</button>');
    loop(figure($('#art'), id === 'savita' ? 'kavita' : id, 342, 280, 27, 'phone'));
  }
  if (S === 'sites' && REAL) {
    const cities = [...new Set(SITES.map((s: any) => s.city))].sort((a, b) => +(b === 'Pune') - +(a === 'Pune'));
    page('sites rs5', `${title('5 sites', plus('site&n=1', 'Add'), 'In 4 places')}${cities.map((c) => { const l = SITES.filter((s: any) => s.city === c); return `<h2>${c}</h2>${l.map((s) => `<button class="big5" data-go="site&k=${s.id}"><img src="/real/${s.id}.png" alt=""><span><b>${s.place}</b><i>${siteCount(s.id)} of ${siteAll(s.id)} at work</i></span><small>${s.name}</small></button>`).join('')}`; }).join('')}<p class="hint">Maps © OpenStreetMap, Overture</p>`);
  } else if (S === 'sites') {
    page('sites', `${title('5 sites', plus('site&n=1', 'Add'))}${SITES.map((s) => `<button class="st" data-go="site&k=${s.id}"><canvas data-m="${s.id}"></canvas><span><b>${s.place}</b>${s.name}<i>${siteCount(s.id)} of ${siteAll(s.id)} at work</i></span></button>`).join('')}`);
    const w = D === 'a' ? 390 : D === 'b' ? 150 : 180, ht = D === 'a' ? 190 : D === 'b' ? 118 : 118;
    $$('[data-m]').forEach((c) => scene(c, c.dataset.m, w, ht, D === 'a' ? 2.35 : 1.45, { ay: c.dataset.m === 'tower' || c.dataset.m === 'scaffold' ? 0.72 : 0.55 })());
  }
  if (S === 'site' && REAL) {
    const k = SITES.find((s) => s.id === (q.get('k') ?? 'dig'))! as any, isNew = !!q.get('n'); let r = 50, ctl: any;
    const KINDS: [string, string][] = [['dig', 'Digging'], ['pour', 'Slab'], ['tower', 'Tower'], ['scaffold', 'Finishing'], ['houses', 'Houses']];
    page('site', `<div class="mp"><div id="art" class="rmp"></div><div class="pn"></div>${back('sites', 'Sites')}<button class="loc">Use my location</button>${osm}</div><h1 class="ctr">${isNew ? 'New site' : `${k.name}, ${k.place}`}</h1><p class="lead">Move the map until the pin is at the gate or the centre.</p>${field('Find it on the map', '', 'placeholder="A place, or a Google Maps link"')}<h2>How far can people be?</h2><div class="stp"><button data-r="-10" aria-label="Smaller">−</button><strong class="t"></strong><button data-r="10" aria-label="Larger">+</button></div><div class="chips even">${[50, 100, 200, 500].map((m) => `<button data-p="${m}">${m} m</button>`).join('')}</div><h2>What's being built?</h2><p class="lead" style="margin:0 0 10px">Workers see this picture on their map.</p><div class="kinds">${KINDS.map(([id, n]) => `<button data-k="${id}"><canvas data-m="${id}"></canvas>${n}</button>`).join('')}</div>${field('Site name', isNew ? '' : k.name)}${field('Address, if you like', isNew ? '' : `${k.place}, ${k.city}`)}${isNew ? '' : '<label class="sw"><span>Site is open</span><input type="checkbox" checked></label>'}`, tabs, '<button class="act go" data-go="sites">Save site</button>');
    const show2 = () => { $('.stp strong').textContent = `${r} m`; $$('[data-p]').forEach((b) => b.classList.toggle('on', +b.dataset.p === r)); ctl?.setRing(r); };
    const pick = (id: string) => { $$('[data-k]').forEach((b) => b.classList.toggle('on', b.dataset.k === id)); ctl?.setKind(id); };
    $$('[data-m]').forEach((c) => scene(c, c.dataset.m, 104, 84, 0.98, { ay: /tower|scaffold/.test(c.dataset.m) ? 0.74 : 0.55 })());
    $$('[data-r]').forEach((b) => (b.onclick = () => { r = Math.min(500, Math.max(20, r + +b.dataset.r)); show2(); })); $$('[data-p]').forEach((b) => (b.onclick = () => { r = +b.dataset.p; show2(); })); $$('[data-k]').forEach((b) => (b.onclick = () => pick(b.dataset.k)));
    show2(); pick(k.id);
    real($('#art'), { kind: k.id, w: 390, h: 330, zoom: 17.7, ring: r, pad: { top: 40 }, onMove: () => {} }).then((c: any) => { ctl = c; show2(); });
  } else if (S === 'site') {
    const k = SITES.find((s) => s.id === (q.get('k') ?? 'dig'))! as any, isNew = !!q.get('n'); let r = 50;
    page('site', `<div class="mp"><canvas id="art"></canvas><div class="pn"></div>${back('sites', 'Sites')}<button class="loc">Use my location</button></div><h1 class="ctr">${isNew ? 'New site' : `${k.name}, ${k.place}`}</h1><p class="lead">Drag the pin to the gate or the centre.</p><h2>How far can people be?</h2><div class="stp"><button data-r="-10" aria-label="Smaller">−</button><strong class="t"></strong><button data-r="10" aria-label="Larger">+</button></div><div class="chips even">${[50, 100, 200, 500].map((m) => `<button data-p="${m}">${m} m</button>`).join('')}</div>${field('Site name', isNew ? '' : k.name)}${field('Address, if you like', isNew ? '' : `${k.place}, Pune`)}${field('Find it on the map', '', 'placeholder="A place, or a Google Maps link"')}${isNew ? '' : '<label class="sw"><span>Site is open</span><input type="checkbox" checked></label>'}`, tabs, '<button class="act go" data-go="sites">Save site</button>');
    const draw = () => { k.r = r; const s = Math.min(1.7, 108 / r); scene($('#art'), k.id, 390, 330, s, { flat: 1, ay: 0.56 })(); $('.stp strong').textContent = `${r} m`; $$('[data-p]').forEach((b) => b.classList.toggle('on', +b.dataset.p === r)); };
    $$('[data-r]').forEach((b) => (b.onclick = () => { r = Math.min(500, Math.max(20, r + +b.dataset.r)); draw(); })); $$('[data-p]').forEach((b) => (b.onclick = () => { r = +b.dataset.p; draw(); })); draw();
  }
  if (S === 'records') {
    const line = (id: string, a: string, b: string, e = '', to = 'record') => `<button class="row li" data-go="${to}">${bust(id)}<span><b>${by(id).name}</b>${siteOf(by(id)).place}</span><em class="t ${e}">${a}<br>${b}</em></button>`;
    const days = `<h2>Today</h2>${line('imran', '7:55', 'Fake location', 'bad')}${line('ramesh', '8:02', 'At work', 'in')}${line('sunita', '7:58', 'At work', 'in')}<h2>Yesterday</h2>${line('joseph', '7:44', 'No check-out', 'bad', 'fix')}${line('meena', '7:36 to 6:10', '10h 34m')}${line('ravi', '7:55 to 5:52', '9h 57m')}${line('asha', '7:53 to 5:32', '9h 39m')}${line('deepak', '7:55 to 5:34', '9h 39m')}`;
    const no = `<h2>Today</h2>${line('ramesh', '7:59', '23 m away', 'bad', 'record')}${line('bala', '7:51', '140 m away', 'bad', 'record')}<h2>Yesterday</h2>${line('yusuf', '7:49', 'Weak GPS', 'bad', 'record')}`;
    page('records', `${title('Attendance', '<button class="add">Download</button>', '16 to 22 December')}<div class="seg"><button class="on">Days</button><button>Refused 3</button></div><div class="chips"><button>All sites</button><button>Everyone</button><button>Any status</button><button>To check 2</button></div><div id="ls">${days}</div>`);
    $$('.seg button').forEach((b, i) => (b.onclick = () => { $$('.seg button').forEach((x) => x.classList.toggle('on', x === b)); $('#ls').innerHTML = i ? no : days; after(); }));
  }
  if (S === 'record' || S === 'fix') {
    const fx = S === 'fix', w = by(fx ? 'joseph' : 'imran');
    page('record', `<div class="mp sm"><canvas id="art"></canvas>${back('records', 'Attendance')}</div><h1 class="ctr">${w.name}</h1><p class="lead">${fx ? 'Yesterday, Hinjewadi' : 'Today, Baner'}</p><div class="alert">${fx ? '<b>No check-out</b>Joseph checked in but never checked out, so the hours are missing.' : '<b>A fake-location app was on</b>The phone may not really have been at the site at check-in.'}</div><div class="io"><div><span>In</span><strong class="t">${fx ? '7:44' : '7:55'}</strong><small>${fx ? '9' : '6'} m from the centre</small></div><div><span>Out</span><strong class="t">${fx ? '?' : 'Not yet'}</strong><small>${fx ? 'Not recorded' : 'Still at work'}</small></div></div><div class="line"><i style="left:${fx ? 6 : 8}%;width:${fx ? 90 : 29}%" class="${fx ? 'q' : ''}"></i></div><div class="hrs"><small>7 AM</small><small>11</small><small>3 PM</small><small>7 PM</small></div>${fx ? `<h2>When did Joseph leave?</h2><div class="chips even"><button>5:30</button><button class="on">6:00</button><button>6:30</button><button>Other</button></div>${field('How do you know?', '', 'placeholder="The supervisor told me"')}` : '<h2>Every try</h2><div class="try"><b>7:55, check-in</b><span>Saved, fake location</span></div><div class="try"><b>7:53, check-in</b><span>Refused, 88 m away</span></div>'}`, tabs, fx ? '<button class="act go" data-go="records">Save check-out at 6:00</button>' : '<button class="act go" data-go="records">It\'s fine, mark as checked</button>');
    if (REAL) { $('#art').outerHTML = '<div id="art" class="rmp"></div>'; $('.mp').insertAdjacentHTML('beforeend', osm); real($('#art'), { kind: w.site, w: 390, h: 250, zoom: 17.6, pad: { top: fx ? 90 : 50 }, sel: w.id, tone: '#e2561a' }); }
    else loop(scene($('#art'), w.site, 390, 250, fx ? 2.6 : 3.6, { ay: fx ? 0.8 : 0.6, sel: w.id }));
    if (fx) $$('.chips button').forEach((b) => b.addEventListener('click', () => ($('.foot .act').textContent = b.textContent === 'Other' ? 'Save check-out' : `Save check-out at ${b.textContent}`)));
  }
  if (S === 'settings') page('settings', `${title('Settings', '', 'For every site and every worker')}<div class="set"><div><b>Remind people to check out</b><span>Sent to anyone still checked in</span></div><strong class="t">7:00 PM</strong></div><div class="set"><div><b>How exact the GPS must be</b><span>Weaker signals are refused</span></div><strong class="t">50 m</strong></div><div class="set"><div><b>Distance for new sites</b><span>You can change it for each site</span></div><strong class="t">100 m</strong></div><div class="set"><div><b>Phone clock warning</b><span>Flags a phone whose clock is wrong</span></div><strong class="t">5 min</strong></div><div class="set"><div><b>Time zone</b><span>Decides when a day starts</span></div><strong>India</strong></div><button class="act quiet" data-go="login" style="margin-top:26px">Log out</button>`);

  function after() {
    $$('[data-f]').forEach((c) => { const g = canvas(c, 50, 50), w = by(c.dataset.f); drawFigure(g, 24, 79, 7.6, { job: 'phone', face: 1, t: 1, hat: w.hat, vest: w.vest, skin: w.skin }); });
    $$('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
  }
  after(); rename();
  $$('.chips:not(:has([data-p]))').forEach((c) => c.addEventListener('click', (e: any) => { if (e.target.tagName === 'BUTTON') [...c.children].forEach((x: any) => x.classList.toggle('on', x === e.target)); }));
}
