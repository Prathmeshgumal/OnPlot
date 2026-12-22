import type { DashboardMapDay } from '@onplot/shared';
import { expect, test } from 'vitest';
import { dashboardToday, employee, site } from '../../testing/fakes';
import { crewsBySite, crewSummary, kindOf, lookOf, offsetM, spotsAt } from './crew';

const day = (over: Partial<DashboardMapDay>): DashboardMapDay => ({ ...dashboardToday().mapDays[0]!, ...over });

test('puts everyone at their site: working first, then finished, then not in yet', () => {
  const days = [
    day({ dayId: 'a', employeeId: 'e1', name: 'Ravi', status: 'COMPLETED' }),
    day({ dayId: 'b', employeeId: 'e2', name: 'Asha' }),
  ];
  const people = [employee({ id: 'e1', name: 'Ravi' }), employee({ id: 'e2', name: 'Asha' }), employee({ id: 'e3', name: 'Bala' }), employee({ id: 'e4', name: 'Old', isActive: false })];
  const [crew] = crewsBySite([site()], days, people);
  expect(crew!.members.map((m) => [m.name, m.state])).toEqual([['Asha', 'working'], ['Ravi', 'finished'], ['Bala', 'notIn']]);
  expect(crewSummary(crew!.members)).toBe('1 finished, 1 not in yet');
});

test('someone checked in at another site is not missing from their own', () => {
  const crews = crewsBySite([site(), site({ id: 's2', name: 'Lake View' })], [day({ employeeId: 'e1', siteId: 's2' })], [employee({ id: 'e1', siteId: 's1' })]);
  expect(crews.map((c) => c.members.length)).toEqual([0, 1]);
  expect(crews.map((c) => crewSummary(c.members))).toEqual(['Nobody assigned', 'Everyone is in']);
});

test('a site not in use shows only if someone checked in there today', () => {
  const closed = site({ isActive: false });
  expect(crewsBySite([closed], [], [employee()])).toEqual([]);
  expect(crewsBySite([closed], [day({})], [])).toHaveLength(1);
});

test('people and sites keep the same look', () => {
  expect(lookOf('e1')).toEqual(lookOf('e1'));
  expect(kindOf('s1')).toBe(kindOf('s1'));
});

test('offsets are metres east and south', () => {
  const [east, south] = offsetM({ lat: 18.5, lng: 73.7 }, 18.501, 73.701);
  expect(east).toBeCloseTo(105.6, 0);
  expect(south).toBeCloseTo(-111.3, 0);
});

test('workers stand where they checked in, but clear of the building and each other', () => {
  const s = site();
  const far = { checkInLat: s.lat, checkInLng: s.lng + 60 / (111_320 * Math.cos((s.lat * Math.PI) / 180)) };
  const crowd = Array.from({ length: 30 }, (_, i) => day({ dayId: `d${i}`, employeeId: `p${i}`, name: `P${i}`, checkInLat: s.lat, checkInLng: s.lng }));
  const [crew] = crewsBySite([s], [day({ dayId: 'far', employeeId: 'far', name: 'A', ...far }), ...crowd], []);
  const spots = spotsAt(s, crew!.members, 25);
  expect(spots).toHaveLength(31);
  expect(spots[0]!.x).toBeCloseTo(60, 0);
  expect(spots[0]!.y).toBeCloseTo(0, 0);
  spots.forEach((a, i) => {
    expect(Math.hypot(a.x, a.y)).toBeGreaterThan(24.9);
    spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(6.9));
  });
});
