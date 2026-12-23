import { expect, test, vi } from 'vitest';
import { toBlock } from './buildings';

vi.mock('maplibre-gl', () => ({ addProtocol: vi.fn() }));

const centre = { lat: 0, lng: 0 };
const M = 1 / 111_320;
/** A square with its lower left corner x, y metres from the centre. */
const square = (x: number, y: number, side: number) => [[[x, y], [x + side, y], [x + side, y + side], [x, y + side], [x, y]].map(([a, b]) => [a! * M, b! * M])];

test('uses the recorded height, then the floors, then a guess from the size', () => {
  expect(toBlock(square(50, 0, 20), { height: 31 }, centre).properties.height).toBe(31);
  expect(toBlock(square(50, 0, 20), { num_floors: 5 }, centre).properties.height).toBe(16);
  expect(toBlock(square(50, 0, 6), {}, centre).properties.height).toBeCloseTo(3.2);
  expect(toBlock(square(50, 0, 30), {}, centre).properties.height).toBeGreaterThan(9);
});

test('measures how far the walls are from the middle of the site', () => {
  expect(toBlock(square(50, -10, 20), {}, centre).properties.away).toBeCloseTo(50, 0);
  expect(toBlock(square(-100, -100, 200), {}, centre).properties.away).toBe(0);
});
