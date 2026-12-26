import { useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Eye,
  EyeOff,
  Feather,
  HeartHandshake,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatRelativeTime, type ChatMode } from '../utils/chatUtils';
import { getModeCssVars } from '../utils/themeUtils';
import {
  filterVaultItems,
  type VaultCategory,
  type VaultItem,
} from '../utils/vaultUtils';
import { MarkdownContent } from './MarkdownContent';

interface VaultDrawerProps {
  open: boolean;
  items: VaultItem[];
  activeMode: ChatMode;
  onClose: () => void;
  onAddItem: (params: { mode: ChatMode; title: string; prompt: string; content: string }) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onDeleteItem: (id: string) => void;
}

const CATEGORY_TABS: Array<{ id: VaultCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'flashcard', label: 'Flashcards' },
  { id: 'creator', label: 'Ideas & Scripts' },
  { id: 'reflection', label: 'Notes' },
];

const CATEGORY_META: Record<
  VaultCategory,
  { label: string; mode: ChatMode; Icon: typeof BookOpen }
> = {
  flashcard: { label: 'Flashcard', mode: 'study', Icon: BookOpen },
  creator: { label: 'Idea / Script', mode: 'creator', Icon: Feather },
  reflection: { label: 'Reflection', mode: 'safe', Icon: HeartHandshake },
};

export function VaultDrawer({
  open,
  items,
  activeMode,
  onClose,
  onAddItem,
  onUpdateTitle,
  onDeleteItem,
}: VaultDrawerProps) {
  const [category, setCategory] = useState<VaultCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [newMode, setNewMode] = useState<ChatMode>(activeMode);
  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newContent, setNewContent] = useState('');

  useEffect(() => {
    if (!open) return;
    setNewMode(activeMode);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeMode, onClose]);

  if (!open) return null;

  const visibleItems = filterVaultItems(items, query, category);
  const modeVars = getModeCssVars(activeMode);

  const counts = {
    all: items.length,
    flashcard: items.filter((i) => i.category === 'flashcard').length,
    creator: items.filter((i) => i.category === 'creator').length,
    reflection: items.filter((i) => i.category === 'reflection').length,
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const startEdit = (item: VaultItem) => {
    setEditingId(item.id);
    setEditingTitle(item.title);
  };

  const commitEdit = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateTitle(id, trimmed.slice(0, 80));
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    onAddItem({
      mode: newMode,
      title: newTitle.trim(),
      prompt: newPrompt.trim(),
      content: newContent.trim(),
    });
    setNewTitle('');
    setNewPrompt('');
    setNewContent('');
    setCreating(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end backdrop-blur-[2px] animate-modal-backdrop"
      style={{ backgroundColor: 'var(--v-overlay)' }}
      role="presentation"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="vault-drawer-title"
        className="relative w-full max-w-xl h-full bg-sidebar border-l border-line shadow-2xl flex flex-col animate-drawer-slide-right theme-surface"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-line-subtle">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bookmark
              className="w-5 h-5 shrink-0"
              style={{ color: modeVars.accent }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="vault-drawer-title"
                className="font-display text-xl font-medium text-ink leading-tight"
              >
                Saved Vault
              </h2>
              <p className="text-[12.5px] text-ink-muted truncate">
                Flashcards, hooks, scripts, and reflections stored locally
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#F5F9F9] hover:brightness-110 transition-all whitespace-nowrap"
              style={{ backgroundColor: modeVars.button }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{creating ? 'Close' : 'Add'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Saved Vault"
              className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & category tabs */}
        <div className="shrink-0 px-5 sm:px-6 py-3.5 space-y-3 border-b border-line-subtle bg-sidebar">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search flashcards, hooks, scripts..."
              aria-label="Search saved vault"
              className="w-full pl-9 pr-3 py-2 rounded-xl text-[13.5px] bg-surface border border-line text-ink placeholder:text-ink-subtle transition-colors"
            />
          </div>

          <div
            className="flex items-center gap-1.5 overflow-x-auto calm-scroll pb-0.5"
            role="tablist"
            aria-label="Vault categories"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-surface-elevated text-ink border border-line-strong'
                      : 'text-ink-muted hover:text-ink hover:bg-hover border border-transparent'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[11px] opacity-70 tabular-nums">{counts[tab.id]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3.5 calm-scroll">
          {creating ? (
            <form
              onSubmit={handleCreateSubmit}
              className="rounded-2xl bg-surface border border-line-strong p-4 space-y-3 animate-soft-rise"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-ink">Quick save to Vault</span>
                <div className="flex items-center gap-1 rounded-lg bg-surface-soft p-0.5 border border-line">
                  {(['study', 'creator', 'safe'] as ChatMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNewMode(m)}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors ${
                        newMode === m
                          ? 'bg-surface-elevated text-ink'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {m === 'study' ? 'Flashcard' : m === 'creator' ? 'Idea' : 'Note'}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Title (optional)"
                maxLength={80}
                className="w-full px-3 py-2 rounded-xl text-[13.5px] bg-surface-soft border border-line text-ink placeholder:text-ink-subtle"
              />

              <input
                type="text"
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                placeholder={
                  newMode === 'study'
                    ? 'Question / front of flashcard'
                    : newMode === 'creator'
                      ? 'Topic or platform (e.g., YouTube Shorts)'
                      : 'Prompt or context (optional)'
                }
                maxLength={280}
                className="w-full px-3 py-2 rounded-xl text-[13.5px] bg-surface-soft border border-line text-ink placeholder:text-ink-subtle"
              />

              <textarea
                rows={4}
                required
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder={
                  newMode === 'study'
                    ? 'Answer / back of flashcard...'
                    : newMode === 'creator'
                      ? 'Paste your hook, outline, or script...'
                      : 'Write a note or takeaway...'
                }
                className="w-full resize-none px-3 py-2 rounded-xl text-[13.5px] leading-relaxed bg-surface-soft border border-line text-ink placeholder:text-ink-subtle"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-3.5 py-1.5 rounded-lg text-[13px] font-medium text-ink-secondary hover:bg-hover transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg text-[13px] font-medium text-[#F5F9F9] hover:brightness-110 transition-all"
                  style={{ backgroundColor: modeVars.button }}
                >
                  Save item
                </button>
              </div>
            </form>
          ) : null}

          {visibleItems.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <Bookmark className="w-7 h-7 text-ink-subtle mx-auto mb-3 opacity-60" aria-hidden="true" />
              <p className="font-display text-lg text-ink">
                {items.length === 0 ? 'Your Vault is empty' : 'No matching saved items'}
              </p>
              <p className="mt-1.5 text-[13.5px] text-ink-muted max-w-xs mx-auto leading-relaxed">
                {items.length === 0
                  ? 'Tap the bookmark icon on any Virel reply to save study flashcards, creator hooks, scripts, or calming reflections here.'
                  : 'Try clearing your search or switching categories.'}
              </p>
            </div>
          ) : (
            visibleItems.map((item) => {
              const meta = CATEGORY_META[item.category];
              const itemVars = getModeCssVars(meta.mode);
              const Icon = meta.Icon;
              const isFlashcard = item.category === 'flashcard';
              const isRevealed = Boolean(revealedIds[item.id]);
              const isExpanded = Boolean(expandedIds[item.id]);
              const isLong = item.content.length > 260;

              return (
                <article
                  key={item.id}
                  className="rounded-2xl bg-surface border border-line p-4 space-y-3 transition-colors theme-surface"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[12px] mb-1">
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{ color: itemVars.accent }}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {meta.label}
                        </span>
                        <span aria-hidden="true" className="text-ink-subtle">·</span>
                        <span className="text-ink-muted tabular-nums">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>

                      {editingId === item.id ? (
                        <div className="flex items-center gap-1.5 mt-1">
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit(item.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            aria-label="Edit saved item title"
                            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg text-[14px] font-medium bg-surface-soft border border-line-strong text-ink"
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            aria-label="Save title"
                            className="p-1.5 rounded-lg text-[#F5F9F9]"
                            style={{ backgroundColor: itemVars.button }}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-[15px] font-semibold text-ink leading-snug break-words">
                          {item.title}
                        </h3>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label="Rename saved item"
                        className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, item.content)}
                        aria-label="Copy saved content"
                        className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5" style={{ color: itemVars.accent }} />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`Remove '${item.title}' from Vault`}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-error-ink hover:bg-error-bg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Card body: interactive flip/reveal for flashcards */}
                  {isFlashcard ? (
                    <div className="space-y-2.5">
                      {item.prompt ? (
                        <div
                          className="rounded-xl px-3.5 py-2.5 border text-[13.5px] leading-relaxed text-ink"
                          style={{
                            backgroundColor: itemVars.tintBg,
                            borderColor: itemVars.tintBorder,
                          }}
                        >
                          <span className="block text-[11px] font-semibold uppercase tracking-wider opacity-75 mb-0.5">
                            Question
                          </span>
                          <p className="whitespace-pre-wrap break-words">{item.prompt}</p>
                        </div>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => toggleReveal(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium bg-surface-elevated border border-line text-ink-secondary hover:text-ink hover:bg-hover transition-colors"
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hide answer</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reveal answer</span>
                          </>
                        )}
                      </button>

                      {isRevealed ? (
                        <div className="rounded-xl bg-surface-soft border border-line-subtle px-3.5 py-3 animate-soft-rise">
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                            Answer
                          </span>
                          <MarkdownContent content={item.content} compact />
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {item.prompt ? (
                        <p className="text-[12.5px] text-ink-muted line-clamp-2 italic">
                          “{item.prompt}”
                        </p>
                      ) : null}
                      <div
                        className={`rounded-xl bg-surface-soft border border-line-subtle px-3.5 py-3 ${
                          !isExpanded && isLong ? 'max-h-36 overflow-hidden relative' : ''
                        }`}
                      >
                        <MarkdownContent content={item.content} compact />
                        {!isExpanded && isLong ? (
                          <div
                            aria-hidden="true"
                            className="absolute inset-x-0 bottom-0 h-12 pointer-events-none"
                            style={{
                              background:
                                'linear-gradient(to top, var(--v-surface-soft), transparent)',
                            }}
                          />
                        ) : null}
                      </div>
                      {isLong ? (
                        <button
                          type="button"
                          onClick={() => toggleExpand(item.id)}
                          className="text-[12.5px] font-medium hover:underline"
                          style={{ color: itemVars.accent }}
                        >
                          {isExpanded ? 'Show less' : 'Read full note'}
                        </button>
                      ) : null}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
