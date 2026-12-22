import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { Painter } from './world/iso';
import { SITES, WORKERS, placeWorker } from './world/people';
import { drawFigure } from './world/figure';
import { drawSite, drawSiteGround, drawSiteRing } from './world/sites';
maplibregl.addProtocol('pmtiles', new Protocol().tile);
// Old building files are deleted after about two months, so ask which is the newest
const LATEST = (await (await fetch('https://stac.overturemaps.org/catalog.json')).json()).latest;
export const SPOTS: Record<string, { at: [number, number]; site: string; place: string; city: string }> = {
  dig: { at: [73.77725, 18.5696], site: 'Station Plaza', place: 'Balewadi', city: 'Pune' },
  pour: { at: [73.78795, 18.55873], site: 'Market Hall', place: 'Baner', city: 'Pune' },
  tower: { at: [77.19265, 28.65461], site: 'Plot 7', place: 'Karol Bagh', city: 'Delhi' },
  scaffold: { at: [77.64118, 12.97799], site: 'Lake View', place: 'Indiranagar', city: 'Bengaluru' },
  houses: { at: [73.89072, 17.95553], site: 'Green Row', place: 'Wai', city: 'Satara' },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const zoomFor = (pxPerM: number, lat: number) => Math.log2((pxPerM * 40075016.686 * Math.cos((lat * Math.PI) / 180)) / 512);
/** o: at, kind, w, h, zoom, move, scene, ring (metres), pad, skip (worker id), pin, extra(t, person, R), onMove */
export function realMap(box: HTMLElement, o: any) {
  let at = o.at as [number, number], kind = o.kind as string, ring = o.ring;
  let R = SITES.find((s) => s.id === kind)!.r; const pt = { type: 'Point', coordinates: at } as any;
  box.style.position = 'relative'; box.innerHTML = '';
  const cls = (...c: string[]) => ['match', ['get', 'class'], c, true, false] as any;
const wide = (m: number) => ['interpolate', ['exponential', 2], ['zoom'], 13, m * 0.055, 20, m * 7.04] as any; // metres to pixels
const text = (id: string, layer: string, filter: any, size: number, extra: any = {}, color = '#2d5c5e') => ({ id, type: 'symbol', source: 'o', 'source-layer': layer, filter, layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': size, 'text-max-width': 8, ...extra }, paint: { 'text-color': color, 'text-halo-color': '#f4fbf8', 'text-halo-width': 1.8 } }) as any;
const map = new maplibregl.Map({
  container: Object.assign(box.appendChild(document.createElement('div')), { style: 'position:absolute;inset:0' }), center: at, zoom: o.zoom ?? 17.45, interactive: o.move ?? true, pitch: o.flat ? 0 : 54.736, bearing: o.flat ? 0 : -45, maxPitch: 60, minZoom: o.min ?? 13, maxZoom: 19.5, attributionControl: false, canvasContextAttributes: { antialias: true },
  style: {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { o: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, v: { type: 'vector', url: `pmtiles://https://overturemaps-extras-us-west-2.s3.amazonaws.com/tiles/${LATEST}/buildings.pmtiles` }, h: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
    light: { anchor: 'map', position: [1.3, 215, 38], color: '#f0fff8', intensity: 0.3 },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#c6e6d7' } },
      { id: 'use', type: 'fill', source: 'o', 'source-layer': 'landuse', paint: { 'fill-color': '#bbdfcf' } },
      { id: 'green', type: 'fill', source: 'o', 'source-layer': 'landcover', filter: cls('grass', 'wood', 'farmland'), paint: { 'fill-color': '#a3d6ae' } },
      { id: 'park', type: 'fill', source: 'o', 'source-layer': 'park', paint: { 'fill-color': '#98d1a5' } },
      { id: 'pitch', type: 'fill', source: 'o', 'source-layer': 'landuse', filter: cls('pitch', 'playground', 'stadium'), paint: { 'fill-color': '#8ccb9c' } },
      { id: 'water', type: 'fill', source: 'o', 'source-layer': 'water', paint: { 'fill-color': '#7cc4dc' } },
      { id: 'stream', type: 'line', source: 'o', 'source-layer': 'waterway', paint: { 'line-color': '#7cc4dc', 'line-width': wide(5) } },
      { id: 'path', type: 'line', source: 'o', 'source-layer': 'transportation', filter: cls('path', 'track'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#e6f5ee', 'line-width': wide(2.4) } },
      { id: 'lane', type: 'line', source: 'o', 'source-layer': 'transportation', filter: cls('service', 'minor'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 13, 0.36, 20, ['match', ['get', 'class'], 'service', 32, 46]] as any } },
      { id: 'road', type: 'line', source: 'o', 'source-layer': 'transportation', filter: cls('tertiary', 'secondary', 'primary', 'trunk', 'motorway'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff3df', 'line-width': wide(12) } },
      { id: 'rail', type: 'line', source: 'o', 'source-layer': 'transportation', filter: cls('rail', 'transit'), paint: { 'line-color': '#8aa7ad', 'line-width': wide(3) } },
      { id: 'raw', type: 'fill', source: 'v', 'source-layer': 'building', paint: { 'fill-opacity': 0 } },
      { id: 'shade', type: 'fill', source: 'h', filter: ['>', ['get', 'd'], o.scene === false ? 3 : R + 2] as any, paint: { 'fill-color': '#1d5a58', 'fill-opacity': 0.13, 'fill-translate': [7, 5] } },
      { id: 'b3', type: 'fill-extrusion', source: 'h', filter: ['>', ['get', 'd'], o.scene === false ? 3 : R + 2] as any, paint: { 'fill-extrusion-color': ['match', ['get', 'c'], 0, '#f4fdf8', 1, '#fff1df', 2, '#dff3f2', '#eefaf0'] as any, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': false } },
      text('rn', 'transportation_name', ['has', 'name'], 12.5, { 'symbol-placement': 'line', 'symbol-spacing': 260 }),
      text('poi', 'poi', ['all', ['has', 'name'], ['<=', ['get', 'rank'], 25], ['>', ['distance', pt], R + 14]], 12, { 'text-padding': 14 }, '#8a4a1f'),
    ],
  } as any,
});
(map as any).setVerticalFieldOfView(6);
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0, ...o.pad });
  let shown = '', known = new Map<string, any>();
/** Turns the building outlines into blocks. Where nobody recorded a height, guess one from the size of the outline. */
function raise() {
  if (map.getZoom() < 14.5) return;
  const kx = 111320 * Math.cos((at[1] * Math.PI) / 180), ky = 110540;
  for (const f of map.getSource('v') ? map.querySourceFeatures('v', { sourceLayer: 'building' }) : []) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    polys.forEach((poly: any, i: number) => {
      const ring = poly[0].map(([a, b]: number[]) => [(a! - at[0]) * kx, (b! - at[1]) * ky]);
      let area = 0, d = 1e9, x = 0, y = 0;
      ring.forEach(([a, b]: number[], j: number) => { const [e, f2] = ring[(j + 1) % ring.length]; area += a! * f2 - e * b!; const len = Math.hypot(e - a!, f2 - b!), n = Math.max(1, Math.ceil(len / 4)); for (let m = 0; m < n; m++) d = Math.min(d, Math.hypot(a! + ((e - a!) * m) / n, b! + ((f2 - b!) * m) / n)); x += a! / ring.length; y += b! / ring.length; });
      area = Math.abs(area) / 2; const seed = Math.abs(Math.round(x * 7.3) * 31 + Math.round(y * 5.1) * 17), q1 = (seed % 97) / 97, pr = f.properties as any;
      const floors = area < 45 ? 1 : area < 130 ? 1 + q1 * 2 : area < 400 ? 2 + q1 * 2 : 3 + q1 * 2, real = pr.height || (pr.num_floors ? pr.num_floors * 3.2 : 0), key = `${pr.id ?? ''}${Math.round(x)},${Math.round(y)}`;
      if (!known.has(key)) known.set(key, { type: 'Feature', geometry: { type: 'Polygon', coordinates: poly }, properties: { h: real || Math.round(floors) * 3.2, d, c: seed % 5, real: !!real, x, y } });
    });
  }
  if (String(known.size) !== shown) { shown = String(known.size); (map.getSource('h') as any).setData({ type: 'FeatureCollection', features: [...known.values()] }); }
}
map.on('idle', raise); map.on('sourcedata', (e: any) => { if (e.sourceId === 'v' && e.tile) raise(); });
  const c = box.appendChild(document.createElement('canvas')), dpr = Math.min(2, devicePixelRatio || 1); c.width = o.w * dpr; c.height = o.h * dpr; c.style.cssText = `position:absolute;left:0;top:0;margin:0;pointer-events:none;width:${o.w}px;height:${o.h}px`;
  const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); const p = new Painter(g);
  let on = false;
  const draw = (t: number) => {
    // The map's angle is a true isometric view, so the drawings line up with it at any zoom
    if (map.getZoom() < 14.5) return void g.clearRect(0, 0, o.w, o.h);
    const s = (512 * 2 ** map.getZoom()) / (40075016.686 * Math.cos((at[1] * Math.PI) / 180)) / 1.2247, q = map.project(at);
    g.clearRect(0, 0, o.w, o.h); p.v = { x: 0, y: 0, s, ax: q.x, ay: q.y }; p.at(0, 0); g.lineJoin = 'round';
    const wide = ring ?? R;
    if (ring) { p.disk(0, 0, wide); g.fillStyle = '#e0500f22'; g.fill(); g.strokeStyle = '#e0500f'; g.lineWidth = 3; g.stroke(); }
    const Q: { d: number; f: () => void }[] = [];
    if (o.scene !== false) { drawSiteGround(p, R * (ring ? 0.8 : 1), 0); if (!ring) drawSiteRing(p, R, calm ? 1 : t); drawSite(kind as any, p, (a: number, b: number, f: () => void, bump = 0) => Q.push({ d: a + b + bump, f: () => { p.at(0, 0); f(); } }), calm ? 1 : t); }
    const person = (w: any, a: number, b: number, z: number, job: any, face: any, tone: string, u: number, d: number) => Q.push({ d, f: () => { p.at(0, 0); const [px, py] = p.p(a, b, z); g.fillStyle = '#14281f47'; g.beginPath(); g.ellipse(px, py, u * 2, u * 1.1, 0, 0, 7); g.fill(); if (tone) { g.strokeStyle = tone; g.lineWidth = 3; g.beginPath(); g.ellipse(px, py, u * 3.2, u * 1.85, 0, 0, 7); g.stroke(); } drawFigure(g, px, py, u, { job, face, t: t + w.in * 0.77, hat: w.hat, vest: w.vest, skin: w.skin }); } });
    if (!ring && o.crew !== false) for (const w of WORKERS as any[]) { if (w.site !== kind || w.id === o.skip || !w.in) continue; const a = placeWorker(w, calm ? 1 : t), sel = w.id === o.sel; person(w, a.x, a.y, a.z, a.job, a.face, sel ? o.tone : '', Math.max(1.8, s * (sel ? 1.4 : 0.95)), sel ? 999 : a.x + a.y + (a.z > 0 ? 30 : a.z < 0 ? -8 : 0)); }
    o.extra?.(t, person, s);
    Q.sort((a, b) => a.d - b.d).forEach((z) => z.f());
  };
  if (o.onMove) { map.on('move', () => { const m = map.getCenter(); at = [m.lng, m.lat]; }); map.on('moveend', () => { known = new Map(); shown = ''; raise(); o.onMove(at); }); }
  map.on('render', () => on && draw(performance.now() / 1000));
  let dead = false; const t0 = performance.now(); const begin = () => { if (dead) return; if (!o.flat && !known.size && performance.now() - t0 < 6000) return void map.once('idle', begin); on = true; o.ready?.(known, R); (window as any).ready = true; let last = 0; const f = (n: number) => { if (dead) return; if (n - last > 32) { last = n; draw(n / 1000); } requestAnimationFrame(f); }; requestAnimationFrame(f); };
  map.once('idle', begin);
  Object.assign(window as any, { map, known });
  return { map, kill: () => { dead = true; map.remove(); }, setKind: (k: string) => (kind = k), setSite: (k: string) => { kind = k; at = SPOTS[k]!.at; R = SITES.find((s) => s.id === k)!.r; known = new Map(); shown = ''; map.setFilter('poi', ['all', ['has', 'name'], ['<=', ['get', 'rank'], 25], ['>', ['distance', { type: 'Point', coordinates: at }], R + 14]] as any); }, setRing: (r: number, px = 140) => { ring = r; map.easeTo({ zoom: zoomFor(Math.min(px / 54, px / r), at[1]), duration: 350 }); } };
}
