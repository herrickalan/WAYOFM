import test from 'node:test';
import assert from 'node:assert/strict';
import programs from '../data/programs.json';
import schedule from '../data/schedule.json';
import { broadcastDay, clock, validGuide } from '../src/services/guide';

test('only coherent, complete guide pairs replace the cache', () => {
  assert.ok(validGuide({ programs, schedule }));
  assert.equal(validGuide({ programs, schedule: { ...schedule, version: 'different' } }), false);
  for (const patch of [{ id: 'missing' }, { end: -1 }, { start: 5 }, { title: '' }]) {
    const copy = structuredClone(schedule);
    Object.assign(copy.days[0]![0]!, patch);
    assert.equal(validGuide({ programs, schedule: copy }), false);
  }
  assert.equal(validGuide({ programs: { ...programs, shows: [] }, schedule }), false);
});

test('Rochester broadcast day rolls over at 6 am in winter and summer', () => {
  assert.equal(broadcastDay(new Date('2026-12-27T10:59Z')), 6);
  assert.equal(broadcastDay(new Date('2026-12-27T11:00Z')), 0);
  assert.equal(broadcastDay(new Date('2026-07-05T10:00Z')), 0);
  assert.equal(clock(1080), '12:00 AM');
  assert.equal(clock(1410), '5:30 AM');
});

test('native date fallback handles missing parts and both DST transitions', t => {
  const parts = t.mock.method(Intl.DateTimeFormat.prototype, 'formatToParts', () => {
    throw new TypeError('formatToParts unavailable');
  });
  for (const [date, hour] of [['2026-03-08', 10], ['2026-11-01', 11]] as const) {
    const start = Date.parse(date + 'T' + hour + ':00Z');
    assert.equal(broadcastDay(new Date(start - 1)), 6);
    assert.equal(broadcastDay(new Date(start)), 0);
  }
  parts.mock.mockImplementation(() => []);
  assert.equal(broadcastDay(new Date('2026-07-05T10:00Z')), 0);
});
