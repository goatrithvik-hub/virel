import { useState } from 'react';
import { Bookmark, MessageSquare, PanelLeftClose, Plus, Search, Trash2, X } from 'lucide-react';
import {
  MODE_CONFIGS,
  filterConversations,
  formatRelativeTime,
  type ChatMode,
  type Conversation,
} from '../utils/chatUtils';
import { getModeCssVars } from '../utils/themeUtils';
import { VirelLogo } from './VirelLogo';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeMode: ChatMode;
  mobileOpen: boolean;
  collapsed: boolean;
  vaultCount: number;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: (mode?: ChatMode) => void;
  onDeleteConversation: (id: string) => void;
  onClearAll: () => void;
  onOpenVault: () => void;
}

const FILTER_OPTIONS: Array<{ id: ChatMode | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'study', label: 'Study' },
  { id: 'creator', label: 'Creator' },
  { id: 'safe', label: 'Safe' },
];

export function Sidebar({
  conversations,
  activeConversationId,
  activeMode,
  mobileOpen,
  collapsed,
  vaultCount,
  onToggleCollapse,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onClearAll,
  onOpenVault,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<ChatMode | 'all'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const visibleConversations = filterConversations(conversations, searchQuery, modeFilter);
  const modeVars = getModeCssVars(activeMode);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-sidebar border-r border-line theme-surface">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <button
          type="button"
          onClick={() => onNewChat(activeMode)}
          className="inline-flex items-center gap-2.5 font-display text-[1.45rem] font-medium tracking-[-0.02em] text-ink hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 text-left"
        >
          <VirelLogo className="w-7 h-7 shrink-0" />
          <span>Virel</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Hide sidebar"
            title="Hide sidebar"
            className="hidden md:inline-flex p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="md:hidden p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary New Chat + Vault button */}
      <div className="px-4 pb-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            onNewChat(activeMode);
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#F5F9F9] transition-all duration-150 hover:brightness-110 whitespace-nowrap"
          style={{ backgroundColor: modeVars.button }}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenVault();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-[13.5px] font-medium bg-surface border border-line text-ink-secondary hover:text-ink hover:bg-hover transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Bookmark
              className="w-4 h-4 shrink-0"
              style={vaultCount > 0 ? { color: modeVars.accent } : undefined}
              aria-hidden="true"
            />
            <span>Saved Vault</span>
          </span>
          <span className="text-[12px] text-ink-muted tabular-nums">{vaultCount}</span>
        </button>
      </div>

      {/* Search & subtle filter */}
      <div className="px-4 pb-3 space-y-2.5">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="w-full pl-8 pr-3 py-2 rounded-lg text-[13px] bg-surface border border-line text-ink placeholder:text-ink-subtle transition-colors"
          />
        </div>

        <div
          className="flex items-center gap-1 p-0.5 rounded-lg bg-canvas border border-line-subtle"
          role="group"
          aria-label="Filter saved chats by mode"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = modeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeFilter(opt.id)}
                className={`flex-1 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation history list */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 calm-scroll">
        {visibleConversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="w-5 h-5 text-ink-subtle opacity-60 mx-auto mb-2" aria-hidden="true" />
            <p className="text-[13px] text-ink-muted leading-relaxed">
              {conversations.length === 0
                ? 'Your saved conversations will stay privately on this device.'
                : 'No matching conversations found.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-1" aria-label="Saved conversations">
            {visibleConversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              const modeLabel = MODE_CONFIGS[conv.mode].label;
              return (
                <li key={conv.id} className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                    className={`w-full text-left pl-3 pr-9 py-2.5 rounded-xl transition-colors ${
                      isSelected
                        ? 'bg-surface-elevated text-ink'
                        : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    }`}
                  >
                    <p className="text-[13.5px] font-medium truncate">{conv.title}</p>
                    <p className="text-[12px] text-ink-muted mt-0.5 truncate tabular-nums">
                      {modeLabel} · {formatRelativeTime(conv.updatedAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    aria-label={`Delete '${conv.title}'`}
                    className="absolute right-2 p-1.5 rounded-lg text-ink-subtle hover:text-error-ink hover:bg-error-bg opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer utility */}
      <div className="px-4 py-3.5 border-t border-line-subtle">
        {conversations.length > 0 ? (
          confirmClear ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-ink-secondary">Clear all chats?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 rounded-md font-medium text-[#FFF5F5] bg-[#B44340] hover:bg-[#9B3734] transition-colors whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 rounded-md font-medium text-ink-secondary hover:bg-hover transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-ink-muted tabular-nums">
                {conversations.length} saved · local only
              </span>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-[12px] font-medium text-ink-muted hover:text-error-ink transition-colors whitespace-nowrap"
              >
                Clear all
              </button>
            </div>
          )
        ) : (
          <p className="text-[12px] text-ink-muted">Stored privately in your browser</p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar (collapsible) */}
      {!collapsed ? (
        <aside className="hidden md:block w-[272px] shrink-0 h-full">{sidebarContent}</aside>
      ) : null}

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 backdrop-blur-[2px] animate-modal-backdrop"
            style={{ backgroundColor: 'var(--v-overlay)' }}
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-2xl animate-drawer-slide-left">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
