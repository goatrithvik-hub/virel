import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  formatFileSize,
  isImageMimeType,
  stripDataUrlPrefix,
  toAttachmentApiPayload,
  toStoredAttachmentMeta,
  validateAttachmentFile,
} from './attachmentUtils';
import {
  buildPersonalizationPayload,
  getFirstName,
  getPersonalizedHeading,
  hasSavedProfile,
  safeLoadProfile,
  sanitizeUserProfile,
} from './profileUtils';
import { safeLoadTheme, toggleThemeMode } from './themeUtils';
import {
  createVaultItem,
  deriveVaultTitle,
  filterVaultItems,
  findVaultItemByMessageId,
  modeToVaultCategory,
  safeLoadVault,
} from './vaultUtils';

// --- Theme utils ---
test('safeLoadTheme defaults to dark and restores light', () => {
  assert.equal(safeLoadTheme(null), 'dark');
  assert.equal(safeLoadTheme('dark'), 'dark');
  assert.equal(safeLoadTheme('invalid'), 'dark');
  assert.equal(safeLoadTheme('light'), 'light');
});

test('toggleThemeMode switches between dark and light', () => {
  assert.equal(toggleThemeMode('dark'), 'light');
  assert.equal(toggleThemeMode('light'), 'dark');
});

// --- Attachment utils ---
test('validateAttachmentFile accepts valid images and PDFs and rejects unsupported/oversized files', () => {
  assert.equal(
    validateAttachmentFile({ name: 'page.png', type: 'image/png', size: 1024 }, 0).valid,
    true,
  );
  assert.equal(
    validateAttachmentFile({ name: 'notes.pdf', type: 'application/pdf', size: 2048 }, 0).valid,
    true,
  );
  assert.equal(
    validateAttachmentFile({ name: 'script.exe', type: 'application/x-msdownload', size: 100 }, 0)
      .valid,
    false,
  );
  assert.equal(
    validateAttachmentFile({ name: 'huge.png', type: 'image/png', size: MAX_ATTACHMENT_BYTES + 1 }, 0)
      .valid,
    false,
  );
  assert.equal(
    validateAttachmentFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }, 0).valid,
    false,
  );
  assert.equal(
    validateAttachmentFile(
      { name: 'fourth.png', type: 'image/png', size: 512 },
      MAX_ATTACHMENTS_PER_MESSAGE,
    ).valid,
    false,
  );
});

test('stripDataUrlPrefix, isImageMimeType, formatFileSize, and payload helpers work cleanly', () => {
  assert.equal(stripDataUrlPrefix('data:image/png;base64,aGVsbG8='), 'aGVsbG8=');
  assert.equal(stripDataUrlPrefix('  rawBase64  '), 'rawBase64');
  assert.equal(isImageMimeType('image/jpeg'), true);
  assert.equal(isImageMimeType('application/pdf'), false);
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB');

  const pending = {
    id: 'att_1',
    name: 'diagram.png',
    mimeType: 'image/png',
    size: 1024,
    base64Data: 'aGVsbG8=',
    previewUrl: 'data:image/png;base64,aGVsbG8=',
  };
  const meta = toStoredAttachmentMeta(pending);
  assert.deepEqual(meta, {
    id: 'att_1',
    name: 'diagram.png',
    mimeType: 'image/png',
    size: 1024,
  });
  assert.deepEqual(toAttachmentApiPayload([pending]), [
    { name: 'diagram.png', mimeType: 'image/png', data: 'aGVsbG8=' },
  ]);
});

// --- Vault utils ---
test('modeToVaultCategory and deriveVaultTitle map modes and clean titles', () => {
  assert.equal(modeToVaultCategory('study'), 'flashcard');
  assert.equal(modeToVaultCategory('creator'), 'creator');
  assert.equal(modeToVaultCategory('safe'), 'reflection');
  assert.equal(deriveVaultTitle('## What is osmosis?', 'Answer', 'study'), 'What is osmosis?');
  assert.equal(deriveVaultTitle('', '', 'creator'), 'Saved idea');
});

test('createVaultItem, safeLoadVault, filterVaultItems, and findVaultItemByMessageId behave reliably', () => {
  const studyCard = createVaultItem({
    sourceMessageId: 'msg_1',
    mode: 'study',
    prompt: 'What is Pythagoras theorem?',
    content: 'a² + b² = c²',
    now: 100,
  });
  const creatorIdea = createVaultItem({
    sourceMessageId: 'msg_2',
    mode: 'creator',
    prompt: 'Morning routine YouTube Shorts hooks',
    content: 'Stop waking up at 5 AM until you try this.',
    now: 200,
  });

  assert.equal(studyCard.category, 'flashcard');
  assert.equal(creatorIdea.category, 'creator');

  const restored = safeLoadVault(JSON.stringify([studyCard, creatorIdea, { invalid: true }]));
  assert.equal(restored.length, 2);
  assert.deepEqual(safeLoadVault('{bad json'), []);

  assert.equal(findVaultItemByMessageId(restored, 'msg_1')?.id, studyCard.id);
  assert.equal(findVaultItemByMessageId(restored, 'missing'), undefined);

  assert.deepEqual(
    filterVaultItems(restored, '', 'all').map((i) => i.id),
    [creatorIdea.id, studyCard.id],
  );
  assert.deepEqual(
    filterVaultItems(restored, 'pythagoras', 'flashcard').map((i) => i.id),
    [studyCard.id],
  );
  assert.deepEqual(filterVaultItems(restored, 'pythagoras', 'creator'), []);
});

// --- Profile utils ---
test('profileUtils safely loads, sanitizes, and personalizes headings', () => {
  assert.deepEqual(safeLoadProfile(null), { name: '', role: '', vibe: 'chill', goals: '' });
  assert.deepEqual(safeLoadProfile('{broken'), { name: '', role: '', vibe: 'chill', goals: '' });

  const sanitized = sanitizeUserProfile({
    name: '  Rithvik Rao  ',
    role: 'Class 10 Student',
    vibe: 'hype',
    goals: 'Ace geometry',
  });
  assert.equal(hasSavedProfile(sanitized), true);
  assert.equal(getFirstName(sanitized.name), 'Rithvik');
  assert.equal(
    getPersonalizedHeading(sanitized, 'study', 'Fallback'),
    'Hey Rithvik, what are we making clear today?',
  );
  assert.equal(
    getPersonalizedHeading(sanitized, 'creator', 'Fallback'),
    'Ready to create, Rithvik?',
  );
  assert.equal(
    getPersonalizedHeading(sanitized, 'safe', 'Fallback'),
    'Take a breath, Rithvik. No rush here.',
  );
  assert.deepEqual(buildPersonalizationPayload(sanitized), {
    name: 'Rithvik Rao',
    role: 'Class 10 Student',
    vibe: 'hype',
    goals: 'Ace geometry',
  });
});
