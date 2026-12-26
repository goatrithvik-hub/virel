import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCreatorHandoffPrompt,
  buildStudyHandoffPrompt,
  extractActionPlanContext,
  sanitizeActionPlan,
} from './actionPlanUtils.ts';

test('sanitizeActionPlan normalizes valid payloads and caps list lengths', () => {
  const raw = {
    summary: '  You are balancing exam stress and video deadlines at once.  ',
    emotionalReset: {
      title: '  Drop your shoulders & exhale  ',
      step: '  Take 3 slow breaths with a longer exhale.  ',
    },
    studyTasks: Array.from({ length: 8 }, (_, idx) => ({
      title: `Chapter ${idx + 1}`,
      detail: `Review key terms for chapter ${idx + 1}`,
    })),
    creatorTasks: [
      { title: 'Study-with-me Reel', detail: 'Film a 20s timelapse at your desk' },
      { title: '', detail: 'Hook idea about overcoming procrastination' },
    ],
    createdAt: 1700000000000,
  };

  const plan = sanitizeActionPlan(raw);
  assert.ok(plan);
  assert.equal(plan.summary, 'You are balancing exam stress and video deadlines at once.');
  assert.equal(plan.emotionalReset.title, 'Drop your shoulders & exhale');
  assert.equal(plan.emotionalReset.step, 'Take 3 slow breaths with a longer exhale.');
  assert.equal(plan.studyTasks.length, 5);
  assert.equal(plan.creatorTasks.length, 2);
  assert.equal(plan.creatorTasks[1].title, 'Hook idea about overcoming procrastination');
  assert.equal(plan.createdAt, 1700000000000);
});

test('sanitizeActionPlan returns null when emotional reset is missing or malformed', () => {
  assert.equal(sanitizeActionPlan(null), null);
  assert.equal(sanitizeActionPlan('bad'), null);
  assert.equal(sanitizeActionPlan({ summary: 'hi' }), null);
  assert.equal(sanitizeActionPlan({ emotionalReset: { title: '  ', step: ' ' } }), null);
});

test('extractActionPlanContext collects recent user vents and target AI reply while skipping errors', () => {
  const ctx = extractActionPlanContext(
    [
      { role: 'user', content: 'I have a calculus quiz and feel behind.' },
      { role: 'assistant', content: 'Oops', error: true },
      { role: 'user', content: 'Also I still have not scripted my YouTube Short.' },
      { role: 'assistant', content: 'That sounds like a lot to hold at once.' },
    ],
    3,
  );

  assert.match(ctx.ventText, /calculus quiz/);
  assert.match(ctx.ventText, /YouTube Short/);
  assert.equal(ctx.replyText, 'That sounds like a lot to hold at once.');
  assert.doesNotMatch(ctx.recentContext, /Oops/);
});

test('buildStudyHandoffPrompt and buildCreatorHandoffPrompt format exact topics and fallback cleanly', () => {
  const studyPrompt = buildStudyHandoffPrompt([
    { title: 'Integration by parts', detail: 'Do 2 gentle practice problems' },
    { title: 'Organic chemistry mechanisms', detail: 'Organic chemistry mechanisms' },
  ]);
  assert.match(studyPrompt, /1\. Integration by parts — Do 2 gentle practice problems/);
  assert.match(studyPrompt, /2\. Organic chemistry mechanisms$/m);

  const creatorPrompt = buildCreatorHandoffPrompt([
    { title: 'Desk reset Short', detail: '15s calm b-roll + honest voiceover' },
  ]);
  assert.match(creatorPrompt, /1\. Desk reset Short — 15s calm b-roll \+ honest voiceover/);

  const emptyStudy = buildStudyHandoffPrompt([]);
  const emptyCreator = buildCreatorHandoffPrompt([]);
  assert.match(emptyStudy, /gentle, low-pressure study block/i);
  assert.match(emptyCreator, /doable video idea/i);
});
