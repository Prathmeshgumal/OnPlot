import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

const LIGHT = { ground: '#c6e6d7', use: '#bbdfcf', green: '#a3d6ae', park: '#98d1a5', water: '#7cc4dc', path: '#e6f5ee', lane: '#ffffff', road: '#fff3df', rail: '#8aa7ad', shadow: '#1d5a58', walls: ['#f4fdf8', '#fff1df', '#dff3f2', '#eefaf0'], text: '#2d5c5e', place: '#8a4a1f', halo: '#f4fbf8' };
const DARK: typeof LIGHT = { ground: '#16302f', use: '#1a3836', green: '#1f4436', park: '#214a39', water: '#1d4a5c', path: '#25454a', lane: '#2f5457', road: '#48605a', rail: '#51696d', shadow: '#000000', walls: ['#3c6664', '#5a5f52', '#355f68', '#446b60'], text: '#b8d6d2', place: '#f0b88f', halo: '#10211f' };

/** Metres to screen pixels, so roads keep their real width while zooming. */
const metres = (m: number): ExpressionSpecification => ['interpolate', ['exponential', 2], ['zoom'], 13, m * 0.055, 20, m * 7.04];
const oneOf = (...names: string[]): FilterSpecification => ['match', ['get', 'class'], names, true, false];

/** Our own look for OpenStreetMap's streets. Buildings nearer than clearM to the centre make room for the site. */
export function siteStyle(dark: boolean, buildings: string | null, clearM: number): StyleSpecification {
  const c = dark ? DARK : LIGHT;
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const line = (id: string, filter: FilterSpecification, color: string, width: ExpressionSpecification): LayerSpecification => ({
    id, type: 'line', source: 'streets', 'source-layer': 'transportation', filter, layout: round, paint: { 'line-color': color, 'line-width': width },
  });
  const area = (id: string, layer: string, color: string, filter?: FilterSpecification): LayerSpecification => ({
    id, type: 'fill', source: 'streets', 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-color': color },
  });
  const name: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  const halo = { 'text-halo-color': c.halo, 'text-halo-width': 1.8 };
  const outside: FilterSpecification = ['>', ['get', 'away'], clearM];
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      streets: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      ...(buildings ? { outlines: { type: 'vector' as const, url: buildings } } : {}),
      blocks: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    light: { anchor: 'map', position: [1.3, 215, 38], color: '#f0fff8', intensity: dark ? 0.4 : 0.3 },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': c.ground } },
      area('use', 'landuse', c.use),
      area('green', 'landcover', c.green, oneOf('grass', 'wood', 'farmland')),
      area('park', 'park', c.park),
      area('pitch', 'landuse', c.park, oneOf('pitch', 'playground', 'stadium')),
      area('water', 'water', c.water),
      { id: 'stream', type: 'line', source: 'streets', 'source-layer': 'waterway', paint: { 'line-color': c.water, 'line-width': metres(5) } },
      line('path', oneOf('path', 'track'), c.path, metres(2.4)),
      line('lane', oneOf('service', 'minor'), c.lane, metres(5.5)),
      line('road', oneOf('tertiary', 'secondary', 'primary', 'trunk', 'motorway'), c.road, metres(12)),
      line('rail', oneOf('rail', 'transit'), c.rail, metres(3)),
      // Not visible themselves: they make the map load the outlines that the blocks are made from
      ...(buildings ? [{ id: 'outlines', type: 'fill', source: 'outlines', 'source-layer': 'building', paint: { 'fill-opacity': 0 } } satisfies LayerSpecification] : []),
      { id: 'known', type: 'fill', source: 'streets', 'source-layer': 'building', paint: { 'fill-opacity': 0 } },
      { id: 'shadows', type: 'fill', source: 'blocks', filter: outside, paint: { 'fill-color': c.shadow, 'fill-opacity': dark ? 0.3 : 0.13, 'fill-translate': [7, 5] } },
      {
        id: 'blocks', type: 'fill-extrusion', source: 'blocks', filter: outside,
        paint: { 'fill-extrusion-color': ['match', ['get', 'shade'], 0, c.walls[0]!, 1, c.walls[1]!, 2, c.walls[2]!, c.walls[3]!], 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-vertical-gradient': false },
      },
      {
        id: 'street-names', type: 'symbol', source: 'streets', 'source-layer': 'transportation_name', filter: ['has', 'name'],
        layout: { 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'symbol-placement': 'line', 'symbol-spacing': 260 }, paint: { 'text-color': c.text, ...halo },
      },
      {
        id: 'places', type: 'symbol', source: 'streets', 'source-layer': 'poi', filter: ['all', ['has', 'name'], ['<=', ['get', 'rank'], 25]],
        layout: { 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-max-width': 8, 'text-padding': 14 }, paint: { 'text-color': c.place, ...halo },
      },
    ],
  };
}
