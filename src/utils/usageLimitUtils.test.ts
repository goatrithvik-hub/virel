import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_FREE_LIMIT,
  consumeFreeUsage,
  formatFreeLimitLabel,
  getMsUntilNextMidnight,
  getRemainingFreeUsage,
  safeLoadDailyUsage,
} from './usageLimitUtils.ts';

test('safeLoadDailyUsage initializes at 0 and resets automatically on a new day', () => {
  assert.deepEqual(safeLoadDailyUsage(null, '2026-12-26'), {
    date: '2026-12-26',
    used: 0,
  });

  const yesterdayJson = JSON.stringify({ date: '2026-12-25', used: 18 });
  assert.deepEqual(safeLoadDailyUsage(yesterdayJson, '2026-12-26'), {
    date: '2026-12-26',
    used: 0,
  });

  const todayJson = JSON.stringify({ date: '2026-12-26', used: 7 });
  assert.deepEqual(safeLoadDailyUsage(todayJson, '2026-12-26'), {
    date: '2026-12-26',
    used: 7,
  });

  assert.deepEqual(safeLoadDailyUsage('not-json', '2026-12-26'), {
    date: '2026-12-26',
    used: 0,
  });
});

test('consumeFreeUsage decrements remaining count down to 0 and resets when date rolls over', () => {
  let state = { date: '2026-12-26', used: 0 };
  assert.equal(getRemainingFreeUsage(state, '2026-12-26'), DAILY_FREE_LIMIT);
  assert.equal(formatFreeLimitLabel(getRemainingFreeUsage(state, '2026-12-26')), '20 / 20 free left');

  state = consumeFreeUsage(state, '2026-12-26');
  assert.equal(getRemainingFreeUsage(state, '2026-12-26'), 19);
  assert.equal(formatFreeLimitLabel(getRemainingFreeUsage(state, '2026-12-26')), '19 / 20 free left');

  for (let i = 0; i < 25; i += 1) {
    state = consumeFreeUsage(state, '2026-12-26');
  }
  assert.equal(state.used, DAILY_FREE_LIMIT);
  assert.equal(getRemainingFreeUsage(state, '2026-12-26'), 0);
  assert.equal(formatFreeLimitLabel(0), '0 / 20 free left');

  // After midnight rollover
  assert.equal(getRemainingFreeUsage(state, '2026-12-27'), DAILY_FREE_LIMIT);
  const rolledOver = consumeFreeUsage(state, '2026-12-27');
  assert.deepEqual(rolledOver, { date: '2026-12-27', used: 1 });
});

test('getMsUntilNextMidnight computes positive delay until local midnight', () => {
  const lateEvening = new Date(2026, 11, 26, 23, 59, 30, 0);
  const ms = getMsUntilNextMidnight(lateEvening);
  assert.ok(ms >= 30_000 && ms <= 30_100);
});
