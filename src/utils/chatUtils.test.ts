import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODE_CONFIGS,
  buildConversationHistoryPayload,
  createConversation,
  deriveConversationTitle,
  exportConversationMarkdown,
  filterConversations,
  formatRelativeTime,
  getBreathPhase,
  isSafeHttpUrl,
  normalizeMathAndMarkup,
  parseMarkdownBlocks,
  safeLoadConversations,
  validatePromptInput,
  type ChatMessage,
  type Conversation,
} from './chatUtils';

test('validatePromptInput rejects empty and oversized prompts', () => {
  assert.equal(validatePromptInput('   \n  ').valid, false);
  assert.equal(validatePromptInput('a'.repeat(8001)).valid, false);
  const ok = validatePromptInput('  Explain entropy simply.  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmed, 'Explain entropy simply.');
});

test('deriveConversationTitle strips markdown and truncates at word boundary', () => {
  assert.equal(deriveConversationTitle('   '), 'New conversation');
  assert.equal(deriveConversationTitle('## Quantum basics'), 'Quantum basics');
  const long =
    'Can you help me brainstorm five calm hooks for a video about balancing college exams and creative work';
  const title = deriveConversationTitle(long);
  assert.ok(title.endsWith('…'));
  assert.ok(title.length <= 47);
});

test('formatRelativeTime produces clean human-readable labels', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(now - 10_000, now), 'Just now');
  assert.equal(formatRelativeTime(now - 5 * 60_000, now), '5m ago');
  assert.equal(formatRelativeTime(now - 3 * 3600_000, now), '3h ago');
  assert.equal(formatRelativeTime(now - 26 * 3600_000, now), 'Yesterday');
  assert.equal(formatRelativeTime(now - 4 * 24 * 3600_000, now), '4d ago');
});

test('filterConversations filters by mode and query and sorts by updatedAt desc', () => {
  const convs: Conversation[] = [
    {
      ...createConversation('study', 100),
      id: 'c1',
      title: 'Organic Chemistry Notes',
      updatedAt: 200,
      messages: [
        { id: 'm1', role: 'user', content: 'Explain chirality', createdAt: 100, mode: 'study' },
      ],
    },
    {
      ...createConversation('creator', 100),
      id: 'c2',
      title: 'Morning Routine Hooks',
      updatedAt: 500,
      messages: [
        { id: 'm2', role: 'user', content: 'Hooks for YouTube Shorts', createdAt: 100, mode: 'creator' },
      ],
    },
    {
      ...createConversation('safe', 100),
      id: 'c3',
      title: 'Exam Stress Check-in',
      updatedAt: 350,
      messages: [
        { id: 'm3', role: 'user', content: 'Feeling overwhelmed before chemistry', createdAt: 100, mode: 'safe' },
      ],
    },
  ];

  assert.deepEqual(
    filterConversations(convs, '', 'all').map((c) => c.id),
    ['c2', 'c3', 'c1'],
  );
  assert.deepEqual(
    filterConversations(convs, 'chemistry', 'all').map((c) => c.id),
    ['c3', 'c1'],
  );
  assert.deepEqual(
    filterConversations(convs, 'chemistry', 'study').map((c) => c.id),
    ['c1'],
  );
  assert.deepEqual(filterConversations(convs, 'nonexistent', 'all'), []);
});

test('buildConversationHistoryPayload omits error and empty messages and caps length', () => {
  const messages: ChatMessage[] = [
    { id: '1', role: 'user', content: 'First', createdAt: 1, mode: 'study' },
    { id: '2', role: 'assistant', content: 'Error happened', createdAt: 2, mode: 'study', error: true },
    { id: '3', role: 'assistant', content: '   ', createdAt: 3, mode: 'study' },
    { id: '4', role: 'assistant', content: 'Second', createdAt: 4, mode: 'study' },
    { id: '5', role: 'user', content: 'Third', createdAt: 5, mode: 'study' },
  ];
  assert.deepEqual(buildConversationHistoryPayload(messages, 2), [
    { role: 'assistant', content: 'Second' },
    { role: 'user', content: 'Third' },
  ]);
});

test('exportConversationMarkdown includes title, mode, messages, and disclaimer', () => {
  const conv: Conversation = {
    id: 'c1',
    title: 'Mitosis Basics',
    mode: 'study',
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    messages: [
      { id: '1', role: 'user', content: 'Explain mitosis', createdAt: 1, mode: 'study' },
      { id: '2', role: 'assistant', content: 'Mitosis divides a cell into two.', createdAt: 2, mode: 'study' },
    ],
  };
  const md = exportConversationMarkdown(conv);
  assert.ok(md.includes('# Mitosis Basics'));
  assert.ok(md.includes('Mode: Study Helper'));
  assert.ok(md.includes('### You'));
  assert.ok(md.includes('### Virel'));
  assert.ok(md.includes('AI companion — not a substitute for professional mental health advice.'));
});

test('safeLoadConversations recovers cleanly from malformed storage JSON', () => {
  assert.deepEqual(safeLoadConversations(null), []);
  assert.deepEqual(safeLoadConversations('{bad json'), []);
  assert.deepEqual(safeLoadConversations('{"not":"array"}'), []);

  const validRaw = JSON.stringify([
    createConversation('safe', 1000),
    { id: 'bad', title: 'Invalid mode', mode: 'unknown', messages: [], createdAt: 1, updatedAt: 1 },
  ]);
  const loaded = safeLoadConversations(validRaw);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].mode, 'safe');
});

test('parseMarkdownBlocks handles headings, lists, blockquotes, code blocks, and paragraphs', () => {
  const sample = [
    '## Overview',
    'Line one',
    'Line two',
    '',
    '- Alpha',
    '- Beta',
    '',
    '1. First',
    '2. Second',
    '',
    '> Take a quiet breath.',
    '',
    '```ts',
    'const x = 1;',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sample);
  assert.equal(blocks[0].type, 'heading');
  assert.deepEqual(blocks[1], { type: 'paragraph', text: 'Line one\nLine two' });
  assert.deepEqual(blocks[2], { type: 'ul', items: ['Alpha', 'Beta'] });
  assert.deepEqual(blocks[3], { type: 'ol', items: ['First', 'Second'] });
  assert.deepEqual(blocks[4], { type: 'blockquote', lines: ['Take a quiet breath.'] });
  assert.deepEqual(blocks[5], { type: 'code', language: 'ts', code: 'const x = 1;' });
});

test('isSafeHttpUrl blocks javascript and data URIs', () => {
  assert.equal(isSafeHttpUrl('https://findahelpline.com'), true);
  assert.equal(isSafeHttpUrl('http://example.com'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('getBreathPhase transitions cleanly through inhale, hold, and exhale', () => {
  const inhale = getBreathPhase(0);
  assert.equal(inhale.label, 'Inhale slowly');
  assert.equal(inhale.secondsLeft, 4);
  assert.equal(inhale.cycle, 1);

  const hold = getBreathPhase(4.5);
  assert.equal(hold.label, 'Hold gently');
  assert.equal(hold.secondsLeft, 4);
  assert.equal(hold.scale, 1.1);

  const exhale = getBreathPhase(9);
  assert.equal(exhale.label, 'Exhale softly');
  assert.equal(exhale.secondsLeft, 5);

  const cycleTwo = getBreathPhase(14);
  assert.equal(cycleTwo.cycle, 2);
  assert.equal(cycleTwo.label, 'Inhale slowly');
});

test('normalizeMathAndMarkup converts raw LaTeX into clean Unicode symbols without touching code spans', () => {
  assert.equal(
    normalizeMathAndMarkup('In $\\triangle ABC$, $\\angle A = 90^\\circ$ and $x^2 + y^2 = r^2$.'),
    'In △ABC, ∠A = 90° and x² + y² = r².',
  );
  assert.equal(
    normalizeMathAndMarkup('Area is $\\frac{1}{2} \\times b \\times h$ and $\\sqrt{16} = 4$.'),
    'Area is ½ × b × h and √16 = 4.',
  );
  assert.equal(
    normalizeMathAndMarkup('Use `\\triangle` and `$HOME` inside code.'),
    'Use `\\triangle` and `$HOME` inside code.',
  );
  assert.equal(
    normalizeMathAndMarkup('The workbook costs $5 and the pen costs $2.'),
    'The workbook costs $5 and the pen costs $2.',
  );
  assert.equal(
    normalizeMathAndMarkup('<math>\\theta \\geq 45^\\circ</math>'),
    'θ ≥ 45°',
  );
});

test('parseMarkdownBlocks normalizes prose math while preserving fenced code blocks', () => {
  const blocks = parseMarkdownBlocks([
    'Since $\\angle B = 60^\\circ$, find $x$.',
    '',
    '```latex',
    '\\triangle ABC',
    '```',
  ].join('\n'));
  assert.deepEqual(blocks[0], { type: 'paragraph', text: 'Since ∠B = 60°, find x.' });
  assert.deepEqual(blocks[1], { type: 'code', language: 'latex', code: '\\triangle ABC' });
});

test('study helper quiz prompts ask for one multiple-choice question at a time', () => {
  const quizStarter = MODE_CONFIGS.study.starterPrompts.find((p) => p.label === 'Quiz me on biology');
  const conceptStarter = MODE_CONFIGS.study.starterPrompts.find((p) => p.label === 'Break down a concept');
  const quizAction = MODE_CONFIGS.study.quickActions.find((a) => a.label === 'Quiz me');

  assert.ok(quizStarter?.prompt.includes('ONE question at a time'));
  assert.ok(conceptStarter?.prompt.includes('1 multiple-choice quiz question'));
  assert.ok(quizAction?.prompt.includes('ONE multiple-choice question'));
});
