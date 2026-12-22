import { expect, test } from 'vitest';
import { pose, project, ROUND } from './crane';

test('a girder hangs still where it belongs when it is let go, and is never shown twice', () => {
  for (const round of [0, 1, 2, 3]) {
    const before = pose(round * ROUND + 16.39);
    expect(before).toMatchObject({ yaw: 0, lifted: 1, placed: round });
    expect(before.sway).toBeCloseTo(0);
    expect(pose(round * ROUND + 16.41)).toMatchObject({ drop: before.drop, lifted: 0, placed: round + 1 });
  }
});

test('the girder on the truck is where the crane picks it up', () => {
  const end = pose(ROUND - 0.01);
  const start = pose(ROUND);
  expect(end).toMatchObject({ truck: 0, loaded: true, lifted: 0, drop: start.drop, angle: start.angle, reach: start.reach });
  expect(start).toMatchObject({ truck: 0, loaded: false, lifted: 1, yaw: 0 });
  expect(start.sway).toBeCloseTo(0);
});

test('the truck stays until its girder is well clear', () => {
  const lift = pose(0).drop - pose(5).drop;
  expect(pose(5).truck).toBe(0);
  expect(lift).toBeGreaterThan(300);
});

test('things further away look smaller and closer to the ground', () => {
  const [x, y] = project([100, 96, 0]);
  const [farX, farY] = project([100, 96, -400]);
  expect(farX).toBeLessThan(x);
  expect(farY).toBeGreaterThan(y);
});
