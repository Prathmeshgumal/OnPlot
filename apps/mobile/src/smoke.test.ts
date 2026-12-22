import { normalizePhone } from '@onplot/shared';

test('the mobile app can import @onplot/shared', () => {
  expect(normalizePhone('98765 43210')).toBe('+919876543210');
});
