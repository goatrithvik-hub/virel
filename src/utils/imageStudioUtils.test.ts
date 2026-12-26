import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDownloadSlug,
  buildStyledImagePrompt,
  formatElapsedSeconds,
  getImageAspectOption,
  getImageStyleOption,
  isValidImageAspectRatio,
  isValidImageStyle,
  prepareSvgWithDimensions,
  sanitizeSvgMarkup,
  validateImagePrompt,
} from './imageStudioUtils.ts';

test('isValidImageAspectRatio allows only supported studio ratios', () => {
  assert.equal(isValidImageAspectRatio('1:1'), true);
  assert.equal(isValidImageAspectRatio('16:9'), true);
  assert.equal(isValidImageAspectRatio('9:16'), true);
  assert.equal(isValidImageAspectRatio('4:3'), true);
  assert.equal(isValidImageAspectRatio('21:9'), false);
  assert.equal(isValidImageAspectRatio(null), false);
});

test('isValidImageStyle checks defined Visual Studio style IDs', () => {
  assert.equal(isValidImageStyle('diagram'), true);
  assert.equal(isValidImageStyle('thumbnail'), true);
  assert.equal(isValidImageStyle('moodboard'), true);
  assert.equal(isValidImageStyle('minimal'), true);
  assert.equal(isValidImageStyle('cinematic'), true);
  assert.equal(isValidImageStyle('sketch'), true);
  assert.equal(isValidImageStyle('unknown'), false);
});

test('validateImagePrompt rejects empty, too short, and oversized prompts', () => {
  assert.equal(validateImagePrompt('').valid, false);
  assert.equal(validateImagePrompt('   ').valid, false);
  assert.equal(validateImagePrompt('tiny').valid, false);
  assert.equal(validateImagePrompt('A'.repeat(601)).valid, false);
  assert.equal(validateImagePrompt('Clean diagram of the water cycle with soft arrows').valid, true);
});

test('buildStyledImagePrompt and dimensions helpers format visual styles cleanly', () => {
  const result = buildStyledImagePrompt('Mitosis cell phases', 'diagram');
  assert.match(result, /^Mitosis cell phases\. Visual style:/);
  assert.match(result, /flowchart/i);
  assert.equal(buildStyledImagePrompt('  ', 'moodboard'), '');
  assert.equal(getImageStyleOption('thumbnail').label, 'YT Thumbnail');

  const dims = getImageAspectOption('16:9');
  assert.equal(dims.width, 1280);
  assert.equal(dims.height, 720);
});

test('sanitizeSvgMarkup strips scripts, event handlers, and external URLs while preserving valid SVG', () => {
  const raw =
    '```svg\n<svg viewBox="0 0 1280 720"><script>alert(1)</script><foreignObject><div>bad</div></foreignObject><rect x="0" y="0" width="1280" height="720" fill="#111827" onclick="evil()"/><text x="64" y="90" fill="#ffffff">Focus Loop</text><a href="https://evil.test">x</a></svg>\n```';
  const clean = sanitizeSvgMarkup(raw, 1280, 720);
  assert.ok(clean);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /<foreignObject/i);
  assert.doesNotMatch(clean, /onclick=/i);
  assert.doesNotMatch(clean, /https:\/\/evil\.test/i);
  assert.match(clean, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(clean, /viewBox="0 0 1280 720"/);
  assert.match(clean, /Focus Loop/);

  assert.equal(sanitizeSvgMarkup('not svg markup at all', 1024, 1024), null);
});

test('prepareSvgWithDimensions and buildDownloadSlug produce export-ready SVG and filenames', () => {
  const sized = prepareSvgWithDimensions(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect width="100" height="100"/></svg>',
    1280,
    720,
  );
  assert.match(sized, /width="1280" height="720"/);
  assert.equal(buildDownloadSlug('Krebs Cycle Study Diagram!'), 'krebs-cycle-study-diagram');
  assert.equal(buildDownloadSlug('   '), 'virel-visual');
});

test('formatElapsedSeconds formats elapsed time as mm:ss', () => {
  assert.equal(formatElapsedSeconds(0), '0:00');
  assert.equal(formatElapsedSeconds(9), '0:09');
  assert.equal(formatElapsedSeconds(74), '1:14');
});
