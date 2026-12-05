// The 12-hour Eastern helper (eastern.ts): both changes of the clock, midnight and noon, the turn of the year, and every
// 5 minutes of the days around them held against Node's own time zone data.
//   node --test src/time/eastern.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { eastern } from './eastern.ts';

const at = (iso: string) => eastern(new Date(iso));
const MIN = 60_000;

test('midnight is 12:00 AM and noon is 12:00 PM; the date turns at Eastern midnight, not at UTC midnight', () => {
  assert.deepEqual(at('2026-12-05T05:00:00Z'), { time: '12:00 AM', date: 'December 5', weekday: 'Sat', year: 2026 });
  assert.deepEqual(at('2026-12-05T04:59:00Z'), { time: '11:59 PM', date: 'December 4', weekday: 'Fri', year: 2026 });
  assert.equal(at('2026-12-05T17:00:00Z').time, '12:00 PM');
  assert.equal(at('2026-12-05T02:42:00Z').time, '9:42 PM');
  assert.deepEqual(at('2027-01-01T04:59:00Z'), { time: '11:59 PM', date: 'December 31', weekday: 'Thu', year: 2026 });
  assert.deepEqual(at('2027-01-01T05:00:00Z'), { time: '12:00 AM', date: 'January 1', weekday: 'Fri', year: 2027 });
});

test('spring forward (March 8, 2026): 1:59 AM is followed by 3:00 AM', () => {
  assert.equal(at('2026-03-08T06:59:00Z').time, '1:59 AM');
  assert.equal(at('2026-03-08T07:00:00Z').time, '3:00 AM');
  assert.equal(at('2026-03-08T04:59:00Z').time, '11:59 PM');   // the evening before, still standard time
  assert.equal(at('2026-03-08T04:59:00Z').date, 'March 7');
});

test('fall back (November 1, 2026): 1:30 AM comes twice, then 2:00 AM is standard time', () => {
  assert.equal(at('2026-11-01T05:30:00Z').time, '1:30 AM');   // daylight time
  assert.equal(at('2026-11-01T06:30:00Z').time, '1:30 AM');   // standard time
  assert.equal(at('2026-11-01T07:00:00Z').time, '2:00 AM');
  assert.equal(at('2026-11-01T03:59:00Z').date, 'October 31');
  assert.equal(at('2026-11-01T04:00:00Z').time, '12:00 AM');
});

test('a Date and its milliseconds give the same', () => {
  const d = new Date('2026-07-04T16:05:00Z');
  assert.deepEqual(eastern(d), eastern(d.getTime()));
  assert.equal(eastern(d).time, '12:05 PM');
});

test('every 5 minutes across both changes, the new year and midnights of 2026 to 2028 equals Node\'s own Eastern clock', () => {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true, month: 'long', day: 'numeric', weekday: 'short', year: 'numeric' });
  const want = (ms: number) => {
    const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, x.value]));
    return { time: `${p.hour}:${p.minute} ${p.dayPeriod}`, date: `${p.month} ${p.day}`, weekday: p.weekday, year: Number(p.year) };
  };
  const days = ['2026-03-07', '2026-03-08', '2026-03-09', '2026-10-31', '2026-11-01', '2026-11-02', '2026-12-31', '2027-01-01',
    '2027-03-14', '2027-11-07', '2028-03-12', '2028-11-05', '2028-02-29'];
  let n = 0;
  for (const day of days) {
    const from = Date.parse(`${day}T00:00:00Z`);
    for (let ms = from; ms < from + 24 * 60 * MIN; ms += 5 * MIN, n++) assert.deepEqual(eastern(ms), want(ms), new Date(ms).toISOString());
  }
  assert.equal(n, days.length * 288);
});
