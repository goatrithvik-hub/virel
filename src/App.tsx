import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Crown,
  Download,
  Menu,
  Moon,
  PanelLeftOpen,
  Sun,
  UserRound,
  Wind,
} from 'lucide-react';
import { BreathingModal } from './components/BreathingModal';
import { ChatMessageList } from './components/ChatMessageList';
import { Composer } from './components/Composer';
import { EmptyState } from './components/EmptyState';
import { ImageStudioView } from './components/ImageStudioView';
import { ModeToggle, type WorkspaceMode } from './components/ModeToggle';
import { PersonalizeModal } from './components/PersonalizeModal';
import { SafeSpaceWidgets } from './components/SafeSpaceWidgets';
import { Sidebar } from './components/Sidebar';
import { UpgradeProModal } from './components/UpgradeProModal';
import { VaultDrawer } from './components/VaultDrawer';
import { VirelLogo } from './components/VirelLogo';
import { WelcomeCard } from './components/WelcomeCard';
import {
  buildCreatorHandoffPrompt,
  buildStudyHandoffPrompt,
  extractActionPlanContext,
  sanitizeActionPlan,
  type ActionPlanItem,
} from './utils/actionPlanUtils';
import {
  toAttachmentApiPayload,
  toStoredAttachmentMeta,
  type PendingAttachment,
} from './utils/attachmentUtils';
import {
  MAX_PROMPT_LENGTH,
  STORAGE_KEY,
  buildConversationHistoryPayload,
  createConversation,
  createId,
  deriveConversationTitle,
  exportConversationMarkdown,
  safeLoadConversations,
  validatePromptInput,
  type ChatMessage,
  type ChatMode,
  type Conversation,
} from './utils/chatUtils';
import {
  DAILY_MOOD_STORAGE_KEY,
  formatLocalDateKey,
  safeLoadDailyMood,
  type DailyMoodState,
  type MoodId,
} from './utils/engagementUtils';
import {
  DEFAULT_PROFILE,
  PROFILE_STORAGE_KEY,
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  buildPersonalizationPayload,
  getFirstName,
  safeLoadProfile,
  type UserProfile,
} from './utils/profileUtils';
import {
  THEME_STORAGE_KEY,
  getModeCssVars,
  safeLoadTheme,
  toggleThemeMode,
  type ThemeMode,
} from './utils/themeUtils';
import {
  MAX_VAULT_ITEMS,
  VAULT_STORAGE_KEY,
  createVaultItem,
  findVaultItemByMessageId,
  safeLoadVault,
  type VaultItem,
} from './utils/vaultUtils';
import {
  DAILY_FREE_LIMIT,
  DAILY_USAGE_STORAGE_KEY,
  consumeFreeUsage,
  formatFreeLimitLabel,
  getMsUntilNextMidnight,
  getRemainingFreeUsage,
  safeLoadDailyUsage,
  type DailyUsageState,
} from './utils/usageLimitUtils';

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      return safeLoadConversations(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return [];
    }
  });
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<ChatMode>('study');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('study');
  const [proToken, setProToken] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem('virel.proToken.v1');
    } catch {
      return null;
    }
  });
  const [proConfigured, setProConfigured] = useState<boolean | null>(null);
  const [composerValue, setComposerValue] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return safeLoadTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'dark';
    }
  });
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [upgradeProOpen, setUpgradeProOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('virel.welcomeDismissed.v1') === 'true';
    } catch {
      return false;
    }
  });
  const [vaultItems, setVaultItems] = useState<VaultItem[]>(() => {
    try {
      return safeLoadVault(window.localStorage.getItem(VAULT_STORAGE_KEY));
    } catch {
      return [];
    }
  });
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      return safeLoadProfile(window.localStorage.getItem(PROFILE_STORAGE_KEY));
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  });
  const [dailyMood, setDailyMood] = useState<DailyMoodState | null>(() => {
    try {
      return safeLoadDailyMood(window.localStorage.getItem(DAILY_MOOD_STORAGE_KEY));
    } catch {
      return null;
    }
  });
  const [generatingPlanId, setGeneratingPlanId] = useState<string | null>(null);
  const [planErrors, setPlanErrors] = useState<Record<string, string>>({});
  const [collapsedPlanIds, setCollapsedPlanIds] = useState<Record<string, boolean>>({});
  const [focusComposerSignal, setFocusComposerSignal] = useState(0);
  const [dailyUsage, setDailyUsage] = useState<DailyUsageState>(() => {
    try {
      return safeLoadDailyUsage(window.localStorage.getItem(DAILY_USAGE_STORAGE_KEY));
    } catch {
      return { date: formatLocalDateKey(), used: 0 };
    }
  });

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  // Sync theme attribute & browser chrome color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#F7F4EE' : '#0E1214');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage unavailable
    }
  }, [theme]);

  // Sync state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [conversations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [profile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vaultItems));
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [vaultItems]);

  useEffect(() => {
    try {
      if (dailyMood) {
        window.localStorage.setItem(DAILY_MOOD_STORAGE_KEY, JSON.stringify(dailyMood));
      } else {
        window.localStorage.removeItem(DAILY_MOOD_STORAGE_KEY);
      }
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [dailyMood]);

  // Persist daily usage quota & reset automatically at local midnight
  useEffect(() => {
    try {
      window.localStorage.setItem(DAILY_USAGE_STORAGE_KEY, JSON.stringify(dailyUsage));
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [dailyUsage]);

  useEffect(() => {
    const syncToday = () => {
      const todayKey = formatLocalDateKey();
      setDailyUsage((prev) => (prev.date === todayKey ? prev : { date: todayKey, used: 0 }));
    };

    let timerId = 0;
    const scheduleNextMidnight = () => {
      timerId = window.setTimeout(() => {
        syncToday();
        scheduleNextMidnight();
      }, getMsUntilNextMidnight());
    };

    scheduleNextMidnight();
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);

  // Keep scroll near bottom during streaming or new messages
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [
    activeConversation?.messages.length,
    activeConversation?.messages[activeConversation.messages.length - 1]?.content,
  ]);

  // Clean up abort controller on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  // Persist Pro session token safely for this browser session
  useEffect(() => {
    try {
      if (proToken) {
        window.sessionStorage.setItem('virel.proToken.v1', proToken);
      } else {
        window.sessionStorage.removeItem('virel.proToken.v1');
      }
    } catch {
      // Storage unavailable
    }
  }, [proToken]);

  // Check whether Pro access code is configured when opening Image Studio or Upgrade modal
  useEffect(() => {
    if (workspaceMode !== 'image' && !upgradeProOpen) return;
    let cancelled = false;
    fetch('/api/pro/status', {
      headers: proToken ? { Authorization: `Bearer ${proToken}` } : undefined,
    })
      .then((res) => res.json())
      .then((data: { configured?: boolean; unlocked?: boolean }) => {
        if (cancelled) return;
        setProConfigured(Boolean(data.configured));
        if (proToken && !data.unlocked) {
          setProToken(null);
        }
      })
      .catch(() => {
        // Keep current status on transient failure
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceMode, upgradeProOpen, proToken]);

  const handleModeChange = useCallback(
    (nextMode: WorkspaceMode) => {
      if (isStreaming) return;
      setWorkspaceMode(nextMode);
      setValidationError(null);
      if (nextMode === 'image') {
        return;
      }
      setActiveMode(nextMode);
      if (
        activeConversation &&
        activeConversation.messages.length > 0 &&
        activeConversation.mode !== nextMode
      ) {
        setActiveConversationId(null);
      }
    },
    [activeConversation, isStreaming],
  );

  const handleNewChat = useCallback(
    (modeOverride?: ChatMode) => {
      stopStreaming();
      const targetMode = modeOverride ?? activeMode;
      setActiveMode(targetMode);
      setWorkspaceMode(targetMode);
      setActiveConversationId(null);
      setComposerValue('');
      setPendingAttachments([]);
      setValidationError(null);
    },
    [activeMode, stopStreaming],
  );

  const handleSelectConversation = useCallback(
    (id: string) => {
      stopStreaming();
      const target = conversations.find((c) => c.id === id);
      if (!target) return;
      setActiveConversationId(id);
      setActiveMode(target.mode);
      setWorkspaceMode(target.mode);
      setPendingAttachments([]);
      setValidationError(null);
    },
    [conversations, stopStreaming],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) {
        stopStreaming();
        setActiveConversationId(null);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeConversationId, stopStreaming],
  );

  const handleClearAll = useCallback(() => {
    stopStreaming();
    setConversations([]);
    setActiveConversationId(null);
  }, [stopStreaming]);

  const handleExport = useCallback(() => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const markdown = exportConversationMarkdown(activeConversation);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug =
      activeConversation.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'virel-chat';
    link.href = url;
    link.download = `${safeSlug}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [activeConversation]);

  const handleToggleSaveToVault = useCallback(
    (message: ChatMessage, precedingPrompt: string) => {
      setVaultItems((prev) => {
        const existing = findVaultItemByMessageId(prev, message.id);
        if (existing) {
          return prev.filter((item) => item.id !== existing.id);
        }
        const nextItem = createVaultItem({
          sourceMessageId: message.id,
          mode: message.mode,
          prompt: precedingPrompt,
          content: message.content,
        });
        return [nextItem, ...prev].slice(0, MAX_VAULT_ITEMS);
      });
    },
    [],
  );

  const handleAddVaultItem = useCallback(
    (params: { mode: ChatMode; title: string; prompt: string; content: string }) => {
      const nextItem = createVaultItem(params);
      setVaultItems((prev) => [nextItem, ...prev].slice(0, MAX_VAULT_ITEMS));
    },
    [],
  );

  const handleUpdateVaultTitle = useCallback((id: string, title: string) => {
    setVaultItems((prev) => prev.map((item) => (item.id === id ? { ...item, title } : item)));
  }, []);

  const handleDeleteVaultItem = useCallback((id: string) => {
    setVaultItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleToggleCollapsePlan = useCallback((messageId: string) => {
    setCollapsedPlanIds((prev) => ({
      ...prev,
      [messageId]: !prev[messageId],
    }));
  }, []);

  const handleGenerateActionPlan = useCallback(
    async (message: ChatMessage, messageIndex: number) => {
      if (!activeConversation || generatingPlanId) return;
      const convId = activeConversation.id;
      const context = extractActionPlanContext(activeConversation.messages, messageIndex);

      setGeneratingPlanId(message.id);
      setPlanErrors((prev) => {
        const next = { ...prev };
        delete next[message.id];
        return next;
      });
      setCollapsedPlanIds((prev) => ({ ...prev, [message.id]: false }));

      try {
        const res = await fetch('/api/action-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ventText: context.ventText,
            replyText: context.replyText,
            recentContext: context.recentContext,
            profile: buildPersonalizationPayload(profile),
          }),
        });

        let payload: { plan?: unknown; error?: string } = {};
        try {
          payload = (await res.json()) as { plan?: unknown; error?: string };
        } catch {
          payload = {};
        }

        if (!res.ok) {
          throw new Error(
            payload.error || 'Could not create your Calm Action Plan right now. Please try again.',
          );
        }

        const cleanedPlan = sanitizeActionPlan(payload.plan);
        if (!cleanedPlan) {
          throw new Error('Received an incomplete action plan. Please try again.');
        }

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === convId
              ? {
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((m) =>
                    m.id === message.id ? { ...m, actionPlan: cleanedPlan } : m,
                  ),
                }
              : conv,
          ),
        );
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Could not create your Calm Action Plan right now. Please try again.';
        setPlanErrors((prev) => ({ ...prev, [message.id]: msg }));
      } finally {
        setGeneratingPlanId((current) => (current === message.id ? null : current));
      }
    },
    [activeConversation, generatingPlanId, profile],
  );

  const handleHandoffToMode = useCallback(
    (targetMode: 'study' | 'creator', prefillText: string) => {
      stopStreaming();
      setActiveMode(targetMode);
      setWorkspaceMode(targetMode);
      setActiveConversationId(null);
      setPendingAttachments([]);
      setValidationError(null);
      setComposerValue(prefillText);
      setFocusComposerSignal((n) => n + 1);
    },
    [stopStreaming],
  );

  const handleSendStudyTasks = useCallback(
    (tasks: ActionPlanItem[]) => {
      handleHandoffToMode('study', buildStudyHandoffPrompt(tasks));
    },
    [handleHandoffToMode],
  );

  const handleSendCreatorTasks = useCallback(
    (tasks: ActionPlanItem[]) => {
      handleHandoffToMode('creator', buildCreatorHandoffPrompt(tasks));
    },
    [handleHandoffToMode],
  );

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      mode: ChatMode,
      prompt: string,
      historyMessages: ChatMessage[],
      assistantMsgId: string,
      attachments: PendingAttachment[] = [],
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === convId
              ? {
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
                }
              : conv,
          ),
        );
      };

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            message: prompt,
            history: buildConversationHistoryPayload(historyMessages),
            profile: buildPersonalizationPayload(profile),
            ...(attachments.length > 0
              ? { attachments: toAttachmentApiPayload(attachments) }
              : {}),
          }),
          signal: controller.signal,
        });

        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('text/event-stream')) {
          let errorMessage = 'Unable to reach the AI service right now. Please try again.';
          try {
            const payload = await res.json();
            if (payload && typeof payload.error === 'string') {
              errorMessage = payload.error;
            }
          } catch {
            // Keep default message
          }
          updateAssistant((m) => ({ ...m, content: errorMessage, error: true }));
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          updateAssistant((m) => ({
            ...m,
            content: 'Streaming response could not be opened. Please try again.',
            error: true,
          }));
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let receivedError = false;

        const processEvent = (rawEvent: string) => {
          const line = rawEvent.split(/\r?\n/).find((l) => l.startsWith('data:'));
          if (!line) return;
          const jsonText = line.slice(5).trim();
          if (!jsonText) return;

          try {
            const event = JSON.parse(jsonText) as {
              type?: string;
              text?: string;
              message?: string;
            };
            if (event.type === 'delta' && typeof event.text === 'string') {
              accumulated += event.text;
              const snapshot = accumulated;
              updateAssistant((m) => ({ ...m, content: snapshot, error: false }));
            } else if (event.type === 'error') {
              receivedError = true;
              updateAssistant((m) => ({
                ...m,
                content: event.message || 'Something went wrong while generating a reply.',
                error: true,
              }));
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            if (buffer.trim()) {
              processEvent(buffer);
              buffer = '';
            }
            break;
          }
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            processEvent(rawEvent);
          }
        }

        if (!receivedError && accumulated.trim().length === 0) {
          updateAssistant((m) => ({
            ...m,
            content: 'No response was returned. Please try again.',
            error: true,
          }));
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setConversations((prev) =>
            prev.map((conv) => {
              if (conv.id !== convId) return conv;
              const target = conv.messages.find((m) => m.id === assistantMsgId);
              if (target && target.content.trim().length === 0) {
                return {
                  ...conv,
                  messages: conv.messages.filter((m) => m.id !== assistantMsgId),
                };
              }
              return conv;
            }),
          );
          return;
        }
        updateAssistant((m) => ({
          ...m,
          content:
            'Connection lost before finishing the reply. Please check your connection and try again.',
          error: true,
        }));
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [profile],
  );

  const isProUnlocked = Boolean(proToken);
  const freeRemaining = useMemo(() => getRemainingFreeUsage(dailyUsage), [dailyUsage]);

  const tryConsumeDailyQuota = useCallback((): boolean => {
    if (proToken) return true;
    const todayKey = formatLocalDateKey();
    const remaining = getRemainingFreeUsage(dailyUsage, todayKey);
    if (remaining <= 0) {
      return false;
    }
    setDailyUsage((prev) => consumeFreeUsage(prev, todayKey));
    return true;
  }, [dailyUsage, proToken]);

  const sendPrompt = useCallback(
    async (rawText: string, attachmentsToSend: PendingAttachment[] = []) => {
      if (isStreaming) return;
      if (!proToken && getRemainingFreeUsage(dailyUsage, formatLocalDateKey()) <= 0) {
        setUpgradeProOpen(true);
        return;
      }

      const trimmedInput = rawText.trim();
      const hasFiles = attachmentsToSend.length > 0;

      if (!hasFiles) {
        const check = validatePromptInput(rawText);
        if (!check.valid) {
          setValidationError(check.error || 'Please enter a valid message.');
          return;
        }
      } else if (trimmedInput.length > MAX_PROMPT_LENGTH) {
        setValidationError(
          `Please keep your message under ${MAX_PROMPT_LENGTH.toLocaleString()} characters.`,
        );
        return;
      }

      if (!tryConsumeDailyQuota()) {
        setUpgradeProOpen(true);
        return;
      }

      const displayContent = trimmedInput;
      const apiPrompt =
        trimmedInput ||
        (attachmentsToSend.length === 1
          ? `Please review and explain this attached file (${attachmentsToSend[0].name}).`
          : 'Please review and explain these attached files.');

      setValidationError(null);
      setComposerValue('');
      setPendingAttachments([]);

      const now = Date.now();
      const storedAttachments = hasFiles
        ? attachmentsToSend.map(toStoredAttachmentMeta)
        : undefined;

      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: displayContent,
        createdAt: now,
        mode: activeMode,
        ...(storedAttachments ? { attachments: storedAttachments } : {}),
      };
      const assistantMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        mode: activeMode,
      };

      const titleSeed = displayContent || attachmentsToSend[0]?.name || 'Attached file';

      let targetConvId = activeConversation?.id ?? null;
      let priorMessages: ChatMessage[] = [];

      if (targetConvId && activeConversation) {
        priorMessages = activeConversation.messages;
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === targetConvId
              ? {
                  ...conv,
                  title:
                    conv.messages.length === 0 ? deriveConversationTitle(titleSeed) : conv.title,
                  updatedAt: now,
                  messages: [...conv.messages, userMsg, assistantMsg],
                }
              : conv,
          ),
        );
      } else {
        const created = createConversation(activeMode, now);
        created.title = deriveConversationTitle(titleSeed);
        created.messages = [userMsg, assistantMsg];
        targetConvId = created.id;
        setConversations((prev) => [created, ...prev]);
        setActiveConversationId(created.id);
      }

      await streamAssistantReply(
        targetConvId,
        activeMode,
        apiPrompt,
        priorMessages,
        assistantMsg.id,
        attachmentsToSend,
      );
    },
    [
      activeConversation,
      activeMode,
      dailyUsage,
      isStreaming,
      proToken,
      streamAssistantReply,
      tryConsumeDailyQuota,
    ],
  );

  const handleRegenerateOrRetry = useCallback(async () => {
    if (!activeConversation || isStreaming) return;
    if (!tryConsumeDailyQuota()) {
      setUpgradeProOpen(true);
      return;
    }
    const msgs = activeConversation.messages;
    let lastUserIndex = -1;
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const lastUser = msgs[lastUserIndex];
    const priorHistory = msgs.slice(0, lastUserIndex);
    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      mode: activeConversation.mode,
    };

    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === activeConversation.id
          ? {
              ...conv,
              updatedAt: Date.now(),
              messages: [...msgs.slice(0, lastUserIndex + 1), assistantMsg],
            }
          : conv,
      ),
    );

    const retryPrompt =
      lastUser.content.trim() || 'Please review the previous message again.';

    await streamAssistantReply(
      activeConversation.id,
      activeConversation.mode,
      retryPrompt,
      priorHistory,
      assistantMsg.id,
    );
  }, [activeConversation, isStreaming, streamAssistantReply, tryConsumeDailyQuota]);

  const currentMessages = activeConversation?.messages ?? [];
  const hasMessages = currentMessages.length > 0;
  const isImageMode = workspaceMode === 'image';
  const activeVars = getModeCssVars(isImageMode ? 'image' : activeMode);
  const proVars = getModeCssVars('image');
  const savedFirstName = getFirstName(profile.name);
  const showWelcomeCard = !savedFirstName && !welcomeDismissed;

  const dismissWelcomeCard = useCallback(() => {
    setWelcomeDismissed(true);
    try {
      window.localStorage.setItem('virel.welcomeDismissed.v1', 'true');
    } catch {
      // Storage unavailable
    }
  }, []);

  const handleWelcomeSaveName = useCallback(
    (rawName: string) => {
      const cleaned = rawName.trim();
      if (cleaned) {
        setProfile((prev) => ({
          ...prev,
          name: cleaned,
          updatedAt: Date.now(),
        }));
      }
      dismissWelcomeCard();
    },
    [dismissWelcomeCard],
  );

  return (
    <div className="h-full w-full flex bg-canvas text-ink overflow-hidden theme-surface">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeMode={activeMode}
        mobileOpen={mobileSidebarOpen}
        collapsed={sidebarCollapsed}
        vaultCount={vaultItems.length}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onClearAll={handleClearAll}
        onOpenVault={() => setVaultOpen(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full">
        {/* Clean single-row top bar */}
        <header className="shrink-0 flex items-center justify-between gap-0.5 sm:gap-3 px-1.5 sm:px-6 py-3 bg-canvas border-b border-line-subtle theme-surface">
          <div className="flex items-center gap-0.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-1 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Show sidebar"
                title="Show sidebar"
                className="hidden md:inline-flex items-center justify-center p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
              >
                <PanelLeftOpen className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => handleNewChat(activeMode)}
              aria-label="Virel home"
              className={`${
                sidebarCollapsed ? 'inline-flex' : 'md:hidden inline-flex'
              } items-center gap-1.5 sm:gap-2 font-display text-[1.02rem] md:text-[1.28rem] font-medium tracking-[-0.02em] text-ink hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 mr-0.5 md:mr-1`}
            >
              <VirelLogo className="w-5 h-5 md:w-6 md:h-6 shrink-0" />
              <span className="hidden min-[440px]:inline">Virel</span>
            </button>

            <ModeToggle
              activeMode={workspaceMode}
              onChangeMode={handleModeChange}
              disabled={isStreaming}
            />
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {!isImageMode && activeMode === 'safe' ? (
              <button
                type="button"
                onClick={() => setBreathingOpen(true)}
                aria-label="Open breathing reset"
                title="1-minute breathing reset"
                className="inline-flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 hover:bg-hover"
                style={{ color: activeVars.accent }}
              >
                <Wind className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Breathe</span>
              </button>
            ) : null}

            {!isImageMode && hasMessages ? (
              <button
                type="button"
                onClick={handleExport}
                aria-label="Export conversation as Markdown"
                title="Export conversation"
                className="hidden sm:inline-flex items-center gap-1.5 p-2 xl:px-2.5 rounded-lg text-[13px] font-medium text-ink-muted hover:text-ink hover:bg-hover transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Export</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              aria-label={`Open Saved Vault (${vaultItems.length} saved)`}
              title="Saved Vault"
              className="relative inline-flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-2 rounded-lg text-[13px] font-medium text-ink-secondary hover:text-ink hover:bg-hover transition-colors whitespace-nowrap shrink-0"
            >
              <Bookmark
                className="w-4 h-4 shrink-0"
                style={vaultItems.length > 0 ? { color: activeVars.accent } : undefined}
                aria-hidden="true"
              />
              <span className="hidden xl:inline">Vault</span>
              {vaultItems.length > 0 ? (
                <span
                  className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: activeVars.tintBg,
                    color: activeVars.accent,
                  }}
                >
                  {vaultItems.length}
                </span>
              ) : null}
            </button>

            {!isProUnlocked ? (
              <button
                type="button"
                onClick={() => setUpgradeProOpen(true)}
                aria-label={`${formatFreeLimitLabel(freeRemaining)} — click to view Free vs Pro plans`}
                title={`Shared daily free limit (${freeRemaining} of ${DAILY_FREE_LIMIT} left today)`}
                className={`hidden md:inline-flex items-center px-2.5 py-1.5 rounded-lg text-[12px] font-medium tabular-nums border transition-colors whitespace-nowrap shrink-0 ${
                  freeRemaining === 0
                    ? 'bg-error-bg border-error-border text-error-ink'
                    : 'bg-surface-soft border-line text-ink-secondary hover:text-ink hover:border-line-strong'
                }`}
              >
                {formatFreeLimitLabel(freeRemaining)}
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setUpgradeProOpen(true)}
              aria-label={isProUnlocked ? '✨ PRO Unlimited' : 'Upgrade to Virel Pro'}
              title={isProUnlocked ? 'Virel Pro Unlimited active' : 'Upgrade to Virel Pro'}
              className="inline-flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-2 rounded-lg text-[13px] font-semibold border transition-all duration-150 hover:brightness-105 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: proVars.tintBg,
                borderColor: proVars.tintBorder,
                color: proVars.accent,
              }}
            >
              {isProUnlocked ? (
                <>
                  <span className="sm:hidden text-[12px]" aria-hidden="true">✨</span>
                  <span className="hidden sm:inline">✨ PRO Unlimited</span>
                </>
              ) : (
                <>
                  <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Upgrade</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => toggleThemeMode(prev))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="inline-flex items-center justify-center p-1 sm:p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPersonalizeOpen(true)}
              aria-label="Personalize Virel profile"
              title="Personalize"
              className="inline-flex items-center gap-1.5 p-1 sm:px-3 sm:py-2 rounded-lg text-[13px] font-medium bg-surface border border-line text-ink-secondary hover:text-ink hover:border-line-strong hover:bg-hover transition-colors whitespace-nowrap shrink-0"
            >
              <UserRound
                className="w-4 h-4 shrink-0"
                style={savedFirstName ? { color: activeVars.accent } : undefined}
                aria-hidden="true"
              />
              <span className="hidden lg:inline max-w-[110px] truncate">
                {savedFirstName || 'Personalize'}
              </span>
            </button>
          </div>
        </header>

        {isImageMode ? (
          <div key="workspace-image" className="flex-1 min-h-0 flex flex-col animate-mode-switch">
            <ImageStudioView
              proToken={proToken}
              proConfigured={proConfigured}
              freeRemaining={freeRemaining}
              onConsumeDailyQuota={tryConsumeDailyQuota}
              onUnlocked={(token) => setProToken(token)}
              onLock={() => setProToken(null)}
              onOpenUpgradeModal={() => setUpgradeProOpen(true)}
            />
          </div>
        ) : (
          <div key={`workspace-${activeMode}`} className="flex-1 min-h-0 flex flex-col animate-mode-switch">
            {/* Safe Space compact mood & breathing widget */}
            {activeMode === 'safe' ? (
              <SafeSpaceWidgets
                dailyMood={dailyMood}
                isStreaming={isStreaming}
                onSelectMood={(mood: MoodId) =>
                  setDailyMood({
                    mood,
                    date: formatLocalDateKey(),
                    updatedAt: Date.now(),
                  })
                }
                onSendMoodPrompt={(prompt) => sendPrompt(prompt)}
              />
            ) : null}

            {/* Main reading viewport */}
            <div
              ref={scrollContainerRef}
              className="flex-1 min-h-0 overflow-y-auto calm-scroll flex flex-col"
            >
              {hasMessages ? (
                <ChatMessageList
                  messages={currentMessages}
                  isStreaming={isStreaming}
                  vaultItems={vaultItems}
                  generatingPlanId={generatingPlanId}
                  planErrors={planErrors}
                  collapsedPlanIds={collapsedPlanIds}
                  onRetryLast={handleRegenerateOrRetry}
                  onRegenerateLast={handleRegenerateOrRetry}
                  onToggleSaveToVault={handleToggleSaveToVault}
                  onGenerateActionPlan={handleGenerateActionPlan}
                  onToggleCollapsePlan={handleToggleCollapsePlan}
                  onOpenBreathing={() => setBreathingOpen(true)}
                  onSendStudyTasks={handleSendStudyTasks}
                  onSendCreatorTasks={handleSendCreatorTasks}
                />
              ) : (
                <div className="my-auto w-full py-2">
                  <EmptyState
                    mode={activeMode}
                    profile={profile}
                    theme={theme}
                    onSelectPrompt={(prompt) => sendPrompt(prompt)}
                    onOpenBreathing={() => setBreathingOpen(true)}
                  />
                </div>
              )}
            </div>

            {/* Sticky composer with voice-to-text & image/PDF upload */}
            <Composer
              mode={activeMode}
              value={composerValue}
              attachments={pendingAttachments}
              isStreaming={isStreaming}
              validationError={validationError}
              hasMessages={hasMessages}
              isProUnlocked={isProUnlocked}
              freeRemaining={freeRemaining}
              onChange={(next) => {
                setComposerValue(next);
                if (validationError) setValidationError(null);
              }}
              onAddAttachments={(files) =>
                setPendingAttachments((prev) => [...prev, ...files].slice(0, 3))
              }
              onRemoveAttachment={(id) =>
                setPendingAttachments((prev) => prev.filter((item) => item.id !== id))
              }
              onError={setValidationError}
              onSubmit={() => sendPrompt(composerValue, pendingAttachments)}
              onStop={stopStreaming}
              onQuickAction={(prompt) => sendPrompt(prompt)}
              onOpenUpgradeModal={() => setUpgradeProOpen(true)}
              focusSignal={focusComposerSignal}
            />
          </div>
        )}
      </main>

      <WelcomeCard
        open={showWelcomeCard}
        onSaveName={handleWelcomeSaveName}
        onDismiss={dismissWelcomeCard}
      />
      <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
      <PersonalizeModal
        open={personalizeOpen}
        activeMode={activeMode}
        profile={profile}
        onSave={setProfile}
        onReset={() => setProfile({ ...DEFAULT_PROFILE })}
        onClose={() => setPersonalizeOpen(false)}
      />
      <UpgradeProModal
        open={upgradeProOpen}
        proToken={proToken}
        proConfigured={proConfigured}
        onUnlocked={(token) => setProToken(token)}
        onLock={() => setProToken(null)}
        onClose={() => setUpgradeProOpen(false)}
      />
      <VaultDrawer
        open={vaultOpen}
        items={vaultItems}
        activeMode={activeMode}
        onClose={() => setVaultOpen(false)}
        onAddItem={handleAddVaultItem}
        onUpdateTitle={handleUpdateVaultTitle}
        onDeleteItem={handleDeleteVaultItem}
      />
    </div>
  );
}
