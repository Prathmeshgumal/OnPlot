import 'maplibre-gl/dist/maplibre-gl.css';
import { drawFigure, drawSite, drawSiteGround, drawSiteRing, Painter } from '@onplot/drawings';
import type { DashboardRefusedAttempt } from '@onplot/shared';
import { type GeoJSONSource, Map as StreetMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { type Block, buildingFile, setUpBuildingFiles, toBlock } from '../../maps/buildings';
import { siteStyle } from '../../maps/siteStyle';
import { type Crew, kindOf, lookOf, offsetM, spotsAt } from './crew';
import { fitCanvas, wantsLessMotion } from './figures';

interface Props {
  crew: Crew;
  refused: DashboardRefusedAttempt[];
  dark: boolean;
  height: number | string;
  /** The person pointed at in the list next to the map. */
  hoveredId: string | null;
  onHover: (employeeId: string | null) => void;
  onOpen: (dayId: string) => void;
}

/** The drawn sites are about this many metres from middle to edge. */
const DRAWING_M = 44;
/** Half-width of the building in the middle of a drawing. */
const BUILDING_M = 23;
/** This tilt and turn make the map match the angle our drawings are made at. */
const PITCH = 54.736;
const BEARING = -45;
const FRAME_MS = 1000 / 30;
const EARTH_M = 40_075_016.686;
const RED = '#d92d20';

const pixelsPerM = (zoom: number, lat: number) => (512 * 2 ** zoom) / (EARTH_M * Math.cos((lat * Math.PI) / 180));
const zoomFor = (perM: number, lat: number) => Math.log2((perM * EARTH_M * Math.cos((lat * Math.PI) / 180)) / 512);

/** One site on the real streets around it, with today's workers standing about where they checked in. */
export default function SiteScene(props: Props) {
  const { crew, dark, height } = props;
  const box = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  // The drawing loop reads the newest props without the map being rebuilt for each refresh
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { id, lat, lng, radiusM } = crew.site;

  useEffect(() => {
    const el = box.current!;
    const canvas = overlay.current!;
    const centre = { lat, lng };
    const kind = kindOf(id);
    const size = Math.min(1, radiusM / DRAWING_M);
    const clear = DRAWING_M * size + 2;
    const still = wantsLessMotion();
    let map: StreetMap | undefined;
    let frame = 0;
    let gone = false;
    setFailed(false);

    void buildingFile().then((outlines) => {
      if (gone) return;
      setUpBuildingFiles();
      const fit = Math.max(30, Math.min(80, radiusM));
      const zoom = zoomFor(Math.min((el.clientWidth * 0.36) / fit, (el.clientHeight * 0.34) / (fit * 0.577)), lat);
      try {
        map = new StreetMap({
          container: el, style: siteStyle(dark, outlines, clear), center: centre, zoom, minZoom: 14.6, maxZoom: 20.5, pitch: PITCH, bearing: BEARING,
          dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false, canvasContextAttributes: { antialias: true },
        });
      } catch (err) {
        console.warn('site view: could not start the 3D map', err);
        setFailed(true);
        return;
      }
      start(map, !!outlines);
    });

    function start(m: StreetMap, hasOutlines: boolean) {
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      // Almost flat perspective, like the drawings
      m.setVerticalFieldOfView(6);

      const blocks = new Map<string, Block>();
      let source = hasOutlines ? 'outlines' : 'streets';
      const raise = () => {
        if (!m.getSource(source) || !m.getSource('blocks')) return;
        const before = blocks.size;
        for (const f of m.querySourceFeatures(source, { sourceLayer: 'building' })) {
          const shapes = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
          for (const shape of shapes) {
            const { key, ...block } = toBlock(shape, f.properties, centre);
            if (!blocks.has(key)) blocks.set(key, block);
          }
        }
        if (blocks.size !== before) m.getSource<GeoJSONSource>('blocks')?.setData({ type: 'FeatureCollection', features: [...blocks.values()] });
      };
      m.on('idle', raise);
      m.on('sourcedata', (e) => {
        if (e.sourceId === source && e.tile) raise();
      });
      m.on('error', (e) => {
        console.warn('site view:', e.error);
        // Without the satellite outlines, use the buildings OpenStreetMap knows
        if ((e as { sourceId?: string }).sourceId === 'outlines' && blocks.size === 0) {
          source = 'streets';
          raise();
        }
      });

      let w = 0;
      let h = 0;
      let g: CanvasRenderingContext2D | null = null;
      let p: Painter | null = null;
      const resize = () => {
        w = el.clientWidth;
        h = el.clientHeight;
        g = fitCanvas(canvas, w, h);
        p = g && new Painter(g);
      };
      resize();
      m.on('resize', resize);

      let people: { employeeId: string; dayId: string; name: string; x: number; y: number; u: number }[] = [];
      const draw = (t: number) => {
        if (!g || !p) return;
        const { crew, refused, hoveredId } = latest.current;
        const s = pixelsPerM(m.getZoom(), lat) / 1.2247;
        const o = m.project([lng, lat]);
        const view = { x: 0, y: 0, s, ax: o.x, ay: o.y };
        const small = { ...view, s: s * size };
        g.clearRect(0, 0, w, h);
        g.lineJoin = 'round';
        p.at(0, 0);
        p.v = small;
        drawSiteGround(p, DRAWING_M, dark ? 0.4 : 0);
        p.v = view;
        drawSiteRing(p, radiusM, t);

        const queue: { depth: number; draw: () => void }[] = [];
        const painter = p;
        const pen = g;
        drawSite(kind, painter, (x, y, paint, bump = 0) =>
          queue.push({ depth: (x + y + bump) * size, draw: () => { painter.v = small; painter.at(0, 0); paint(); } }), t);
        people = [];
        /** Whoever may be behind the building shows through it faintly. */
        const hidden: (() => void)[] = [];
        const u = Math.max(2.4, Math.min(9, s * 1.15));
        for (const { member, x, y } of spotsAt(crew.site, crew.members, BUILDING_M * size + 4)) {
          const look = lookOf(member.employeeId);
          const on = hoveredId === member.employeeId;
          const pose = { ...look, face: x > y ? (-1 as const) : (1 as const), t: t + look.shift };
          queue.push({
            depth: x + y,
            draw: () => {
              painter.v = view;
              painter.at(0, 0);
              const [px, py] = painter.p(x, y);
              pen.fillStyle = 'rgba(20,40,31,.28)';
              pen.beginPath();
              pen.ellipse(px, py, u * 2, u * 1.1, 0, 0, Math.PI * 2);
              pen.fill();
              if (on || member.day!.needsReview) {
                pen.strokeStyle = member.day!.needsReview ? '#e8540f' : '#ffffff';
                pen.lineWidth = 3;
                pen.beginPath();
                pen.ellipse(px, py, u * 3.2, u * 1.85, 0, 0, Math.PI * 2);
                pen.stroke();
              }
              drawFigure(pen, px, py, u, pose);
              people.push({ employeeId: member.employeeId, dayId: member.day!.dayId, name: member.name, x: px, y: py, u });
            },
          });
          if (x + y < BUILDING_M * size) hidden.push(() => drawFigure(pen, ...painter.p(x, y), u, pose));
        }
        queue.sort((a, b) => a.depth - b.depth);
        for (const q of queue) q.draw();

        painter.v = view;
        painter.at(0, 0);
        g.globalAlpha = 0.5;
        for (const paint of hidden) paint();
        g.globalAlpha = 1;
        for (const a of refused) {
          const [px, py] = painter.p(...offsetM(crew.site, a.lat, a.lng));
          if (px < -200 || px > w + 200 || py < -40 || py > h + 60) continue;
          pen.fillStyle = RED;
          pen.strokeStyle = '#fff';
          pen.lineWidth = 2;
          pen.beginPath();
          pen.arc(px, py - 17, 8, Math.PI * 0.8, Math.PI * 0.2);
          pen.lineTo(px, py);
          pen.closePath();
          pen.fill();
          pen.stroke();
          label(pen, `${a.name} refused`, px, py - 40, RED, '#fff', w);
        }
        const pointed = people.find((q) => q.employeeId === hoveredId);
        if (pointed) label(pen, pointed.name, pointed.x, pointed.y - u * 11.5, '#17171a', '#fff', w);
      };

      const at = (x: number, y: number) =>
        people
          .filter((q) => Math.abs(q.x - x) < Math.max(12, q.u * 2.6) && y > q.y - q.u * 10 && y < q.y + 8)
          .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      m.on('mousemove', (e) => {
        const who = at(e.point.x, e.point.y)?.employeeId ?? null;
        m.getCanvas().style.cursor = who ? 'pointer' : '';
        if (who !== latest.current.hoveredId) latest.current.onHover(who);
      });
      m.on('mouseout', () => latest.current.onHover(null));
      m.on('click', (e) => {
        const who = at(e.point.x, e.point.y);
        if (who) latest.current.onOpen(who.dayId);
      });

      // While the map moves, draw with it so nothing slides; otherwise at a calmer pace
      m.on('render', () => draw(still ? 1 : performance.now() / 1000));
      let last = 0;
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        if (now - last < FRAME_MS) return;
        last = now;
        draw(still ? 1 : now / 1000);
      };
      frame = requestAnimationFrame(tick);
    }

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      map?.remove();
    };
  }, [id, lat, lng, radiusM, dark]);

  return (
    <div className="relative overflow-hidden rounded-xl" style={{ height }} role="group" aria-label={`${crew.site.name} and the streets around it`}>
      <div ref={box} className="!absolute inset-0" />
      <canvas ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      {failed ? <p className="bg-muted absolute inset-0 grid place-items-center p-6 text-center text-sm">This browser can&apos;t show the 3D view. Use the map of all sites instead.</p> : null}
      <p className="bg-card/80 absolute right-2 bottom-2 rounded-md px-2 py-0.5 text-[11px]">
        ©{' '}
        <a className="underline-offset-2 hover:underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>,{' '}
        <a className="underline-offset-2 hover:underline" href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture</a>,{' '}
        <a className="underline-offset-2 hover:underline" href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>
      </p>
    </div>
  );
}

function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, back: string, front: string, within: number) {
  g.font = '600 13px "Public Sans", sans-serif';
  const w = g.measureText(text).width + 18;
  const cx = Math.max(w / 2 + 6, Math.min(within - w / 2 - 6, x));
  g.fillStyle = back;
  g.beginPath();
  g.roundRect(cx - w / 2, y - 12, w, 24, 8);
  g.fill();
  g.fillStyle = front;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, cx, y + 1);
}
