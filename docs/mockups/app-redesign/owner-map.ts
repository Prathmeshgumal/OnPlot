import { SITES, WORKERS } from './world/people';
import { drawFigure } from './world/figure';
import { realMap, SPOTS } from './rmap';
const time = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
/** Refused tries today: metres east and south of the site. */
const REFUSED = [{ id: 'bala', site: 'dig', x: 62, y: 38, away: 29, at: '7:51' }];
const LEFT: Record<string, string> = { gita: '10:50' };
export function ownerMap(el: HTMLElement, isIn: (w: any) => boolean, opt: any = {}) {
  const W = opt.W ?? 390, H = opt.H ?? 390;
  el.innerHTML = `<div class="omh"><h2>On the map</h2><button id="all" hidden>All sites</button></div><div class="omap"><div id="omm" class="rmp"></div><div id="bub"></div><div id="rp"></div><div class="osm">© OpenStreetMap, Overture</div></div><div id="here"></div>`;
  const $ = (s: string) => el.querySelector(s) as any, bub = $('#bub'), here = opt.here ?? $('#here');
  const people = (id: string) => WORKERS.filter((w) => w.site === id), count = (ids: string[]) => ids.reduce((n, id) => n + people(id).filter(isIn).length, 0);
  const all = SITES.map((s) => s.id), bad = new Set(['pour', 'tower']);
  let open: string | null = null;
  const pad = opt.pad ?? { top: 50, bottom: 84, left: 50, right: 50 };
  const box = (ids: string[]) => { const a = ids.map((i) => SPOTS[i]!.at), x = a.map((p) => p[0]), y = a.map((p) => p[1]); return [[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]] as any; };
  const ctl = realMap($('#omm'), { at: [76.5, 21], kind: 'dig', w: W, h: H, zoom: 3.6, min: 2.5, flat: true });
  const map = ctl.map; if (!opt.W) map.scrollZoom.disable(); map.fitBounds(box(all), { padding: 0, animate: false, maxZoom: 5 });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (ids: string[]) => {
    if (ids.length > 1) { close(); $('#all').hidden = ids.length === all.length; map.fitBounds(box(ids), { padding: 0, pitch: 0, bearing: 0, maxZoom: 13.5, duration: calm ? 0 : 1600 }); return; }
    const id = ids[0]!; open = id; ctl.setSite(id); $('#all').hidden = false; list(id);
    map.flyTo({ center: SPOTS[id]!.at, zoom: 17.15, pitch: 54.736, bearing: -45, duration: calm ? 0 : 2600, curve: 1.3 });
  };
  const close = () => { open = null; if (opt.onOpen) opt.onOpen(null); else here.innerHTML = ''; };
  const list = (id: string) => {
    const s = SPOTS[id]!, ps = people(id), rf = REFUSED.filter((r) => r.site === id);
    const row = (w: any, t: string, k = '') => `<button class="row li" data-w="${w.id}"><canvas class="bust" data-f="${w.id}"></canvas><span><b>${w.name}</b>${rf.find((r) => r.id === w.id) ? `Refused at ${rf[0]!.at}, ${rf[0]!.away} m away` : w.role}</span><em class="${k}">${t}</em></button>`;
    const state = (w: any): [string, string, number] => w.id === 'imran' ? ['Fake location', 'bad', 0] : LEFT[w.id] ? [`Left at ${LEFT[w.id]}`, '', 3] : isIn(w) ? [`Since ${time(w.in)}`, 'in', 1] : ['Not in yet', '', 2];
    here.innerHTML = `<h2>${s.place}, ${s.city}</h2>${ps.map((w) => ({ w, s: state(w) })).sort((a, b) => a.s[2] - b.s[2]).map(({ w, s: q }) => row(w, q[0], q[1])).join('')}`;
    opt.onOpen?.(id);
    here.querySelectorAll('[data-w]').forEach((b: any) => (b.onclick = () => (opt.onPerson ? opt.onPerson(b.dataset.w) : (location.href = `phone.html?d=r&s=person&w=${b.dataset.w}`))));
    here.querySelectorAll('[data-f]').forEach((c: any) => { const w = WORKERS.find((k) => k.id === c.dataset.f)!, r = Math.min(2, devicePixelRatio || 1); c.width = c.height = 50 * r; c.style.width = c.style.height = '50px'; const g = c.getContext('2d'); g.scale(r, r); drawFigure(g, 24, 79, 7.6, { job: 'phone', face: 1, t: 1, hat: w.hat, vest: w.vest, skin: w.skin }); });
  };
  // Sites that would touch each other on screen share one number, and split as you go closer
  let was = '';
  const layout = () => {
    const near = map.getZoom() > 15;
    const groups: { ids: string[]; x: number; y: number }[] = [];
    if (!near) for (const id of all) { const p = map.project(SPOTS[id]!.at), g = groups.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 62); if (g) { g.x = (g.x * g.ids.length + p.x) / (g.ids.length + 1); g.y = (g.y * g.ids.length + p.y) / (g.ids.length + 1); g.ids.push(id); } else groups.push({ ids: [id], x: p.x, y: p.y }); }
    const key = groups.map((g) => g.ids.join()).join('|');
    if (key !== was) {
      was = key;
      bub.innerHTML = groups.map((g) => { const c = [...new Set(g.ids.map((i) => SPOTS[i]!.city))], n = count(g.ids), name = c.length > 1 ? `${c[0]} +${c.length - 1}` : g.ids.length > 1 ? c[0] : map.getZoom() > 8 ? SPOTS[g.ids[0]!]!.place : c[0]; return `<button data-ids="${g.ids}" class="${g.ids.some((i) => bad.has(i)) ? 'bad' : ''}" aria-label="${name}: ${n} at work" style="--s:${Math.round(44 + Math.sqrt(n) * 5)}px"><b>${n}</b><span>${name}</span></button>`; }).join('');
      bub.querySelectorAll('button').forEach((b: any) => (b.onclick = () => go(b.dataset.ids.split(','))));
    }
    const pins = near ? REFUSED.filter((r) => r.site === open) : [];
    $('#rp').innerHTML = pins.map((r) => { const o = SPOTS[r.site]!.at, p = map.project([o[0] + r.x / (111320 * Math.cos((o[1] * Math.PI) / 180)), o[1] - r.y / 110540]); return `<div style="left:${p.x}px;top:${p.y}px"><i></i><span>Bala refused, ${r.at}</span></div>`; }).join('');
    groups.forEach((g, i) => (bub.children[i].style.transform = `translate(${g.x}px,${g.y}px) translate(-50%,-50%)`));
  };
  map.setPadding(pad); map.fitBounds(box(all), { padding: 0, animate: false });
  map.on('render', layout); layout();
  $('#all').onclick = () => go(all);
  if (opt.W) return { go, all, kill: ctl.kill };
  document.querySelectorAll<HTMLElement>('[data-site]').forEach((b) => (b.onclick = () => { go([b.dataset.site!]); el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); }));
}
