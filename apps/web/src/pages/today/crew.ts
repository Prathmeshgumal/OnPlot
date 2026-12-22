import type { Job, SiteKind } from '@onplot/drawings';
import type { DashboardMapDay, EmployeeDto, SiteDto } from '@onplot/shared';

export interface CrewMember {
  employeeId: string;
  name: string;
  state: 'working' | 'finished' | 'notIn';
  /** Today's record; missing while the person is not in yet. */
  day: DashboardMapDay | null;
}

export interface Crew {
  site: SiteDto;
  members: CrewMember[];
}

const ORDER = { working: 0, finished: 1, notIn: 2 } as const;

/** Everyone at each active site: who checked in there today, plus who is assigned there but not in yet. */
export function crewsBySite(sites: SiteDto[], days: DashboardMapDay[], employees: EmployeeDto[]): Crew[] {
  const checkedIn = new Set(days.map((d) => d.employeeId));
  return sites
    .map((site) => {
      const members: CrewMember[] = days
        .filter((d) => d.siteId === site.id)
        .map((day) => ({ employeeId: day.employeeId, name: day.name, state: day.status === 'CHECKED_IN' ? 'working' : 'finished', day }));
      for (const e of employees)
        if (e.isActive && e.siteId === site.id && !checkedIn.has(e.id)) members.push({ employeeId: e.id, name: e.name, state: 'notIn', day: null });
      members.sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name));
      return { site, members };
    })
    .filter(({ site, members }) => site.isActive || members.some((m) => m.day));
}

export function crewSummary(members: CrewMember[]): string {
  if (members.length === 0) return 'Nobody assigned';
  const count = (state: CrewMember['state']) => members.filter((m) => m.state === state).length;
  const finished = count('finished');
  const notIn = count('notIn');
  if (!finished && !notIn) return 'Everyone is in';
  return [finished ? `${finished} finished` : null, notIn ? `${notIn} not in yet` : null].filter(Boolean).join(', ');
}

/** The same id always gives the same number, so people and sites keep their look. */
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

const HATS = ['#ffd21f', '#ff8a3c', '#5bb8ff', '#f0564a', '#ffffff'];
const VESTS = ['#ff7a1a', '#f4d21f', '#ff6a3c'];
const SKINS = ['#a9673f', '#8d5432', '#c08457', '#74452b'];
const JOBS: Job[] = ['dig', 'brick', 'signal', 'hammer', 'weld', 'rake'];

export interface Look {
  hat: string;
  vest: string;
  skin: string;
  job: Job;
  /** Seconds to shift the animation by, so nobody moves in step. */
  shift: number;
}

/** A made-up look for each person. It says nothing about the real person. */
export function lookOf(employeeId: string): Look {
  const h = hash(employeeId);
  return {
    hat: HATS[h % HATS.length]!,
    vest: VESTS[(h >>> 4) % VESTS.length]!,
    skin: SKINS[(h >>> 8) % SKINS.length]!,
    job: JOBS[(h >>> 12) % JOBS.length]!,
    shift: ((h >>> 16) % 100) / 7,
  };
}

const KINDS: SiteKind[] = ['tower', 'dig', 'scaffold', 'pour', 'houses'];
/** Which drawing stands in the middle of a site. Only decoration: the app does not know what is being built. */
export const kindOf = (siteId: string): SiteKind => KINDS[hash(siteId) % KINDS.length]!;

const M_PER_DEG = 111_320;
/** Metres east and south of a site's centre. */
export function offsetM(site: { lat: number; lng: number }, lat: number, lng: number): [number, number] {
  return [(lng - site.lng) * M_PER_DEG * Math.cos((site.lat * Math.PI) / 180), (site.lat - lat) * M_PER_DEG];
}

/** How far apart people are drawn, and how far from the middle, where the building is. */
const APART_M = 7;

export interface Spot {
  member: CrewMember;
  x: number;
  y: number;
}

/**
 * Where to draw the people working at a site: at their check-in spot, moved only as far as needed
 * to keep them out of the drawn building (clearM) and off each other.
 */
export function spotsAt(site: SiteDto, members: CrewMember[], clearM: number): Spot[] {
  const spots: Spot[] = [];
  for (const member of members) {
    if (member.state !== 'working' || !member.day) continue;
    const [x0, y0] = offsetM(site, member.day.checkInLat, member.day.checkInLng);
    const away = Math.hypot(x0, y0);
    const angle = away > 0.5 ? Math.atan2(y0, x0) : ((hash(member.employeeId) % 360) * Math.PI) / 180;
    const start = Math.max(away, clearM);
    let best = { x: Math.cos(angle) * start, y: Math.sin(angle) * start };
    search: for (let ring = 0; ring < 12; ring++)
      for (let turn = 0; turn < 24; turn++) {
        const a = angle + (turn % 2 ? -1 : 1) * Math.ceil(turn / 2) * (Math.PI / 12);
        const at = { x: Math.cos(a) * (start + ring * APART_M), y: Math.sin(a) * (start + ring * APART_M) };
        if (spots.every((s) => Math.hypot(s.x - at.x, s.y - at.y) >= APART_M)) {
          best = at;
          break search;
        }
      }
    spots.push({ member, ...best });
  }
  return spots;
}
