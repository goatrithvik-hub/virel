import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREATOR_PROMPT_CHIPS,
  MOOD_OPTIONS,
  diffDaysBetweenKeys,
  getEffectiveStreakCount,
  getExamCountdownDisplay,
  recordStudyActivity,
  safeLoadDailyMood,
  safeLoadExamCountdown,
  safeLoadStudyStreak,
} from './engagementUtils';

test('diffDaysBetweenKeys computes accurate local day gaps across months', () => {
  assert.equal(diffDaysBetweenKeys('2026-12-26', '2026-12-26'), 0);
  assert.equal(diffDaysBetweenKeys('2026-12-25', '2026-12-26'), 1);
  assert.equal(diffDaysBetweenKeys('2026-12-31', '2027-01-01'), 1);
  assert.equal(diffDaysBetweenKeys('2026-12-26', '2026-12-20'), -6);
  assert.equal(diffDaysBetweenKeys('bad-date', '2026-12-26'), null);
});

test('study streak tracks consecutive days, stays idempotent same-day, and resets after missed day', () => {
  const empty = safeLoadStudyStreak(null);
  assert.deepEqual(empty, { count: 0, lastActiveDate: null });
  assert.deepEqual(safeLoadStudyStreak('{broken'), { count: 0, lastActiveDate: null });

  const day1 = recordStudyActivity(empty, '2026-12-24');
  assert.deepEqual(day1, { count: 1, lastActiveDate: '2026-12-24' });

  // Same day does not double-count
  assert.deepEqual(recordStudyActivity(day1, '2026-12-24'), day1);
  assert.deepEqual(getEffectiveStreakCount(day1, '2026-12-24'), { count: 1, loggedToday: true });

  // Next day keeps count visible and increments on activity
  assert.deepEqual(getEffectiveStreakCount(day1, '2026-12-25'), { count: 1, loggedToday: false });
  const day2 = recordStudyActivity(day1, '2026-12-25');
  assert.deepEqual(day2, { count: 2, lastActiveDate: '2026-12-25' });

  // Missed a day -> effective display resets and next activity starts at 1
  assert.deepEqual(getEffectiveStreakCount(day2, '2026-12-27'), { count: 0, loggedToday: false });
  assert.deepEqual(recordStudyActivity(day2, '2026-12-27'), { count: 1, lastActiveDate: '2026-12-27' });
});

test('exam countdown validates dates and formats remaining days cleanly', () => {
  assert.equal(safeLoadExamCountdown(null), null);
  assert.equal(safeLoadExamCountdown('{"date":"not-a-date"}'), null);
  const valid = safeLoadExamCountdown(JSON.stringify({ label: 'Geometry Midterm', date: '2026-12-30' }));
  assert.deepEqual(valid, { label: 'Geometry Midterm', date: '2026-12-30' });

  assert.equal(
    getExamCountdownDisplay(valid, '2026-12-26')?.text,
    '4 days left · Geometry Midterm',
  );
  assert.equal(
    getExamCountdownDisplay(valid, '2026-12-29')?.text,
    '1 day left · Geometry Midterm',
  );
  assert.equal(
    getExamCountdownDisplay(valid, '2026-12-30')?.text,
    'Exam today · Geometry Midterm',
  );
  assert.equal(
    getExamCountdownDisplay(valid, '2027-01-01')?.isPast,
    true,
  );
});

test('daily mood loads only for current day and exposes all four requested moods', () => {
  assert.deepEqual(
    MOOD_OPTIONS.map((m) => m.label),
    ['Calm', 'Overwhelmed', 'Drained', 'Motivated'],
  );
  const saved = JSON.stringify({ mood: 'overwhelmed', date: '2026-12-26', updatedAt: 100 });
  assert.equal(safeLoadDailyMood(saved, '2026-12-26')?.mood, 'overwhelmed');
  assert.equal(safeLoadDailyMood(saved, '2026-12-27'), null);
  assert.equal(safeLoadDailyMood('{"mood":"angry","date":"2026-12-26"}', '2026-12-26'), null);
});

test('creator prompt chips include all three requested workflows', () => {
  assert.deepEqual(
    CREATOR_PROMPT_CHIPS.map((c) => `${c.emoji} ${c.label}`),
    ['🎬 30s Reel Script', '📺 YouTube Hook Scorer', '⚡ Viral Ideas'],
  );
});
