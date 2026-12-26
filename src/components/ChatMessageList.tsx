import { useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ActionPlanItem } from '../utils/actionPlanUtils';
import { formatFileSize, isImageMimeType } from '../utils/attachmentUtils';
import { MODE_CONFIGS, type ChatMessage } from '../utils/chatUtils';
import { getModeCssVars } from '../utils/themeUtils';
import { findVaultItemByMessageId, type VaultItem } from '../utils/vaultUtils';
import { CalmActionPlanCard } from './CalmActionPlanCard';
import { MarkdownContent } from './MarkdownContent';

interface ChatMessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  vaultItems: VaultItem[];
  generatingPlanId: string | null;
  planErrors: Record<string, string>;
  collapsedPlanIds: Record<string, boolean>;
  onRetryLast: () => void;
  onRegenerateLast: () => void;
  onToggleSaveToVault: (message: ChatMessage, precedingPrompt: string) => void;
  onGenerateActionPlan: (message: ChatMessage, messageIndex: number) => void;
  onToggleCollapsePlan: (messageId: string) => void;
  onOpenBreathing: () => void;
  onSendStudyTasks: (tasks: ActionPlanItem[]) => void;
  onSendCreatorTasks: (tasks: ActionPlanItem[]) => void;
}

export function ChatMessageList({
  messages,
  isStreaming,
  vaultItems,
  generatingPlanId,
  planErrors,
  collapsedPlanIds,
  onRetryLast,
  onRegenerateLast,
  onToggleSaveToVault,
  onGenerateActionPlan,
  onToggleCollapsePlan,
  onOpenBreathing,
  onSendStudyTasks,
  onSendCreatorTasks,
}: ChatMessageListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, content: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const helper = document.createElement('textarea');
        helper.value = content;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand('copy');
        helper.remove();
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 2000);
    }
  };

  const lastMessage = messages[messages.length - 1];

  return (
    <div
      className="w-full max-w-4xl mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-8"
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
    >
      {messages.map((message, index) => {
        const isLast = index === messages.length - 1;
        const modeConfig = MODE_CONFIGS[message.mode];
        const modeVars = getModeCssVars(message.mode);

        if (message.role === 'user') {
          return (
            <div key={message.id} className="flex flex-col items-end gap-2 animate-soft-rise">
              {message.attachments && message.attachments.length > 0 ? (
                <div className="flex flex-wrap justify-end gap-2 max-w-[85%] sm:max-w-[78%]">
                  {message.attachments.map((att) => {
                    const isImg = isImageMimeType(att.mimeType);
                    return (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[12.5px] bg-surface border border-line text-ink-secondary"
                      >
                        {isImg ? (
                          <ImageIcon className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                        )}
                        <span className="max-w-[180px] truncate font-medium text-ink">
                          {att.name}
                        </span>
                        <span className="text-[11px] text-ink-subtle tabular-nums">
                          {formatFileSize(att.size)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {message.content ? (
                <div
                  className="max-w-[85%] sm:max-w-[78%] rounded-2xl px-5 py-3.5 text-[16px] leading-[1.72] text-ink whitespace-pre-wrap break-words border theme-surface"
                  style={{
                    backgroundColor: modeVars.tintBg,
                    borderColor: modeVars.tintBorder,
                  }}
                >
                  {message.content}
                </div>
              ) : null}
            </div>
          );
        }

        if (message.error) {
          return (
            <div
              key={message.id}
              className="flex items-start gap-3 rounded-2xl bg-error-bg border border-error-border px-5 py-4 text-error-ink animate-soft-rise"
            >
              <AlertCircle className="w-4.5 h-4.5 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-[15px] leading-relaxed">{message.content}</p>
                {isLast ? (
                  <button
                    type="button"
                    onClick={onRetryLast}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[13.5px] font-medium underline underline-offset-2 hover:opacity-80"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Try again</span>
                  </button>
                ) : null}
              </div>
            </div>
          );
        }

        const isPendingEmpty = isStreaming && isLast && message.content.length === 0;
        const savedVaultEntry = findVaultItemByMessageId(vaultItems, message.id);
        const isSaved = Boolean(savedVaultEntry);

        let precedingPrompt = '';
        for (let i = index - 1; i >= 0; i -= 1) {
          if (messages[i].role === 'user') {
            precedingPrompt = messages[i].content;
            break;
          }
        }

        return (
          <article key={message.id} className="space-y-2.5 animate-soft-rise">
            <div className="flex items-center gap-2 text-[13px] text-ink-muted">
              <span className="font-display font-medium text-[15px] text-ink">Virel</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: modeVars.accent }}>{modeConfig.label}</span>
            </div>

            <div className="pl-0">
              {isPendingEmpty ? (
                <p className="text-[15.5px] text-ink-muted italic">
                  {message.mode === 'safe'
                    ? 'Listening and reflecting…'
                    : message.mode === 'creator'
                      ? 'Shaping ideas…'
                      : 'Working through that…'}
                </p>
              ) : (
                <MarkdownContent content={message.content} />
              )}
            </div>

            {!isPendingEmpty && !(isStreaming && isLast) ? (
              <>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(message.id, message.content)}
                    aria-label={copiedId === message.id ? 'Copied to clipboard' : 'Copy response'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[13px] border transition-all duration-200 whitespace-nowrap ${
                      copiedId === message.id
                        ? 'font-medium'
                        : 'border-transparent text-ink-muted hover:text-ink hover:bg-hover'
                    }`}
                    style={
                      copiedId === message.id
                        ? {
                            color: modeVars.accent,
                            backgroundColor: modeVars.tintBg,
                            borderColor: modeVars.tintBorder,
                          }
                        : undefined
                    }
                  >
                    {copiedId === message.id ? (
                      <Check
                        className="w-3.5 h-3.5 animate-check-pop"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedId === message.id ? 'Copied!' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSaveToVault(message, precedingPrompt)}
                    aria-label={isSaved ? 'Remove response from Saved Vault' : 'Save response to Vault'}
                    aria-pressed={isSaved}
                    className="inline-flex items-center gap-1.5 text-[13px] transition-colors whitespace-nowrap"
                    style={isSaved ? { color: modeVars.accent } : undefined}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                    )}
                    <span className={isSaved ? 'font-medium' : 'text-ink-muted hover:text-ink'}>
                      {isSaved
                        ? 'Saved to Vault'
                        : message.mode === 'study'
                          ? 'Save flashcard'
                          : message.mode === 'creator'
                            ? 'Save to Vault'
                            : 'Save note'}
                    </span>
                  </button>

                  {isLast && lastMessage?.id === message.id ? (
                    <button
                      type="button"
                      onClick={onRegenerateLast}
                      aria-label="Regenerate response"
                      className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Regenerate</span>
                    </button>
                  ) : null}

                  {message.mode === 'safe' ? (
                    <button
                      type="button"
                      disabled={generatingPlanId === message.id}
                      onClick={() => {
                        if (message.actionPlan) {
                          onToggleCollapsePlan(message.id);
                        } else {
                          onGenerateActionPlan(message, index);
                        }
                      }}
                      aria-expanded={
                        message.actionPlan ? !collapsedPlanIds[message.id] : undefined
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[13px] font-medium border transition-all duration-200 hover:brightness-105 whitespace-nowrap disabled:opacity-65 theme-surface"
                      style={{
                        backgroundColor: modeVars.tintBg,
                        borderColor: modeVars.tintBorder,
                        color: modeVars.accent,
                      }}
                    >
                      <Sparkles
                        className={`w-3.5 h-3.5 shrink-0 ${
                          generatingPlanId === message.id ? 'animate-gentle-pulse' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {generatingPlanId === message.id
                          ? 'Creating plan…'
                          : message.actionPlan
                            ? collapsedPlanIds[message.id]
                              ? 'Show Calm Action Plan'
                              : 'Hide Calm Action Plan'
                            : 'Turn into Calm Action Plan'}
                      </span>
                    </button>
                  ) : null}
                </div>

                {message.mode === 'safe' &&
                (generatingPlanId === message.id ||
                  Boolean(planErrors[message.id]) ||
                  (message.actionPlan && !collapsedPlanIds[message.id])) ? (
                  <CalmActionPlanCard
                    plan={message.actionPlan}
                    isLoading={generatingPlanId === message.id}
                    error={planErrors[message.id]}
                    onRefresh={() => onGenerateActionPlan(message, index)}
                    onCollapse={() => onToggleCollapsePlan(message.id)}
                    onOpenBreathing={onOpenBreathing}
                    onSendStudyTasks={onSendStudyTasks}
                    onSendCreatorTasks={onSendCreatorTasks}
                  />
                ) : null}
              </>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
