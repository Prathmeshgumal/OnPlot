import { Protocol } from 'pmtiles';
import { addProtocol } from 'maplibre-gl';

let ready = false;
/** Lets the map read building outlines straight from one big file on the web. */
export function setUpBuildingFiles() {
  if (ready) return;
  addProtocol('pmtiles', new Protocol().tile);
  ready = true;
}

let found: Promise<string | null> | undefined;
/**
 * Overture's building outlines, traced partly from satellite photos. OpenStreetMap alone has very few in India.
 * A new file comes out every month and old ones are deleted, so ask which is the newest.
 */
export function buildingFile(): Promise<string | null> {
  found ??= fetch('https://stac.overturemaps.org/catalog.json', { signal: AbortSignal.timeout(6000) })
    .then(async (r) => {
      const latest: unknown = r.ok ? ((await r.json()) as { latest?: unknown }).latest : null;
      if (typeof latest !== 'string' || !/^[\d.-]+$/.test(latest)) return null;
      return `pmtiles://https://overturemaps-extras-us-west-2.s3.amazonaws.com/tiles/${latest}/buildings.pmtiles`;
    })
    .catch(() => null)
    .then((url) => {
      if (!url) found = undefined; // try again next time
      return url;
    });
  return found;
}

export interface Block {
  type: 'Feature';
  geometry: { type: 'Polygon'; coordinates: number[][][] };
  properties: { height: number; away: number; shade: number };
}

const M_PER_DEG = 111_320;
/**
 * Turns one building outline into a block to raise. Where nobody recorded a height, guess it from the size.
 * `away` is the shortest distance in metres from the site's centre to its walls, 0 if it covers the centre.
 */
export function toBlock(outline: number[][][], known: { height?: unknown; num_floors?: unknown; render_height?: unknown }, centre: { lat: number; lng: number }): Block & { key: string } {
  const kx = M_PER_DEG * Math.cos((centre.lat * Math.PI) / 180);
  const ring = outline[0]!.map(([lng, lat]) => [(lng! - centre.lng) * kx, (lat! - centre.lat) * M_PER_DEG] as const);
  let area = 0;
  let away = Infinity;
  let covers = false;
  let cx = 0;
  let cy = 0;
  ring.forEach(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length]!;
    area += x1 * y2 - x2 * y1;
    cx += x1 / ring.length;
    cy += y1 / ring.length;
    const [dx, dy] = [x2 - x1, y2 - y1];
    const k = Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy || 1)));
    away = Math.min(away, Math.hypot(x1 + dx * k, y1 + dy * k));
    if (y1 > 0 !== y2 > 0 && x1 + (dx * -y1) / dy > 0) covers = !covers;
  });
  area = Math.abs(area) / 2;
  const seed = Math.abs(Math.round(cx * 7.3) * 31 + Math.round(cy * 5.1) * 17);
  const luck = (seed % 97) / 97;
  const floors = area < 45 ? 1 : area < 130 ? 1 + luck * 2 : area < 400 ? 2 + luck * 2 : 3 + luck * 2;
  const number = (v: unknown) => (typeof v === 'number' && v > 0 ? v : 0);
  return {
    key: `${Math.round(cx)},${Math.round(cy)},${Math.round(area)}`,
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: outline },
    properties: { height: number(known.height) || number(known.num_floors) * 3.2 || number(known.render_height) || Math.round(floors) * 3.2, away: covers ? 0 : away, shade: seed % 5 },
  };
}
