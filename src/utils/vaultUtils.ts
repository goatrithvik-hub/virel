import type { ChatMode } from './chatUtils';

export type VaultCategory = 'flashcard' | 'creator' | 'reflection';

export interface VaultItem {
  id: string;
  sourceMessageId?: string;
  category: VaultCategory;
  mode: ChatMode;
  title: string;
  prompt: string;
  content: string;
  createdAt: number;
}

export const VAULT_STORAGE_KEY = 'virel.vault.v1';
export const MAX_VAULT_ITEMS = 200;

export function modeToVaultCategory(mode: ChatMode): VaultCategory {
  if (mode === 'study') return 'flashcard';
  if (mode === 'creator') return 'creator';
  return 'reflection';
}

export function deriveVaultTitle(prompt: string, content: string, mode: ChatMode): string {
  const source = prompt.trim() || content.trim();
  if (!source) {
    return mode === 'study'
      ? 'Saved flashcard'
      : mode === 'creator'
        ? 'Saved idea'
        : 'Saved note';
  }
  const firstLine = source.split(/\r?\n/).find((line) => line.trim().length > 0) ?? source;
  const cleaned = firstLine
    .replace(/^#{1,6}\s+/, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return mode === 'study'
      ? 'Saved flashcard'
      : mode === 'creator'
        ? 'Saved idea'
        : 'Saved note';
  }
  if (cleaned.length <= 64) return cleaned;
  const slice = cleaned.slice(0, 64);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 24 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

export function createVaultItem(params: {
  sourceMessageId?: string;
  mode: ChatMode;
  title?: string;
  prompt: string;
  content: string;
  now?: number;
}): VaultItem {
  const createdAt = typeof params.now === 'number' ? params.now : Date.now();
  const suffix = Math.random().toString(36).slice(2, 8);
  const title =
    params.title && params.title.trim()
      ? params.title.trim().slice(0, 80)
      : deriveVaultTitle(params.prompt, params.content, params.mode);

  return {
    id: `vault_${createdAt}_${suffix}`,
    ...(params.sourceMessageId ? { sourceMessageId: params.sourceMessageId } : {}),
    category: modeToVaultCategory(params.mode),
    mode: params.mode,
    title,
    prompt: params.prompt.trim().slice(0, 400),
    content: params.content.trim(),
    createdAt,
  };
}

const VALID_CATEGORIES = new Set<VaultCategory>(['flashcard', 'creator', 'reflection']);
const VALID_MODES = new Set<ChatMode>(['study', 'creator', 'safe']);

export function safeLoadVault(raw: string | null): VaultItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is VaultItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          VALID_CATEGORIES.has(item.category) &&
          VALID_MODES.has(item.mode) &&
          typeof item.title === 'string' &&
          typeof item.content === 'string' &&
          typeof item.createdAt === 'number',
      )
      .map((item) => ({
        ...item,
        prompt: typeof item.prompt === 'string' ? item.prompt : '',
      }))
      .slice(0, MAX_VAULT_ITEMS);
  } catch {
    return [];
  }
}

export function findVaultItemByMessageId(
  items: VaultItem[],
  messageId: string,
): VaultItem | undefined {
  return items.find((item) => item.sourceMessageId === messageId);
}

export function filterVaultItems(
  items: VaultItem[],
  query: string,
  category: VaultCategory | 'all',
): VaultItem[] {
  const q = query.trim().toLowerCase();
  return items
    .filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}
