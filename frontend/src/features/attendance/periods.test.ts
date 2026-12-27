import { expect, it } from 'vitest';
import { workOf } from './periods';

const of = (...times: string[]) => workOf(times.map((time) => ({ checkIn: time.slice(0, 5), checkOut: time.slice(6) })));

it('counts the work without the breaks, also over midnight', () => {
  expect(of('08:00-17:00')).toEqual({ minutes: 540, nextDay: false });
  expect(of('08:00-12:00', '13:00-17:00')).toEqual({ minutes: 480, nextDay: false });
  expect(of('20:00-04:00')).toEqual({ minutes: 480, nextDay: true });
  expect(of('20:00-23:30', '00:30-04:00')).toEqual({ minutes: 420, nextDay: true });
  expect(workOf([{ checkIn: '00:30', checkOut: '06:00' }], '22:00', '06:00')).toEqual({ minutes: 330, nextDay: true });   // late for the night shift
  expect(of('08:00-')).toEqual({ minutes: 0, nextDay: false });
});
