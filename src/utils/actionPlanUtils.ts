export interface ActionPlanItem {
  title: string;
  detail: string;
}

export interface EmotionalResetStep {
  title: string;
  step: string;
}

export interface CalmActionPlan {
  summary: string;
  emotionalReset: EmotionalResetStep;
  studyTasks: ActionPlanItem[];
  creatorTasks: ActionPlanItem[];
  createdAt: number;
}

export interface PlanSourceMessage {
  role: 'user' | 'assistant';
  content: string;
  error?: boolean;
}

export interface ActionPlanSourceContext {
  ventText: string;
  replyText: string;
  recentContext: string;
}

const MAX_SUMMARY_LENGTH = 260;
const MAX_TITLE_LENGTH = 110;
const MAX_DETAIL_LENGTH = 240;
const MAX_SECTION_ITEMS = 5;
const MAX_CONTEXT_LENGTH = 2400;

function cleanText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function sanitizeItems(raw: unknown): ActionPlanItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ActionPlanItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const title = cleanText(obj.title, MAX_TITLE_LENGTH);
    const detail = cleanText(obj.detail, MAX_DETAIL_LENGTH);
    if (!title && !detail) continue;
    items.push({
      title: title || detail.slice(0, 60),
      detail: detail || title,
    });
    if (items.length >= MAX_SECTION_ITEMS) break;
  }
  return items;
}

export function sanitizeActionPlan(raw: unknown, fallbackTimestamp = Date.now()): CalmActionPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const resetRaw = obj.emotionalReset;
  const resetObj =
    resetRaw && typeof resetRaw === 'object' ? (resetRaw as Record<string, unknown>) : null;

  const resetTitle = cleanText(resetObj?.title, MAX_TITLE_LENGTH);
  const resetStep = cleanText(resetObj?.step ?? resetObj?.detail, MAX_DETAIL_LENGTH + 80);

  if (!resetTitle && !resetStep) {
    return null;
  }

  const summary =
    cleanText(obj.summary, MAX_SUMMARY_LENGTH) ||
    'Here is a calm, bite-sized way to untangle what is on your mind.';

  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : fallbackTimestamp;

  return {
    summary,
    emotionalReset: {
      title: resetTitle || 'Pause and unclench your shoulders',
      step:
        resetStep ||
        'Take three slow breaths in through your nose and longer exhales out through your mouth before touching any task.',
    },
    studyTasks: sanitizeItems(obj.studyTasks),
    creatorTasks: sanitizeItems(obj.creatorTasks),
    createdAt,
  };
}

export function extractActionPlanContext(
  messages: PlanSourceMessage[],
  assistantIndex: number,
): ActionPlanSourceContext {
  const target = messages[assistantIndex];
  const replyText = target?.role === 'assistant' ? target.content.trim().slice(0, MAX_CONTEXT_LENGTH) : '';

  const userMessagesBefore: string[] = [];
  const transcriptLines: string[] = [];

  for (let i = 0; i < assistantIndex; i += 1) {
    const msg = messages[i];
    if (!msg || msg.error || !msg.content.trim()) continue;
    const trimmed = msg.content.trim();
    if (msg.role === 'user') {
      userMessagesBefore.push(trimmed);
    }
    transcriptLines.push(`${msg.role === 'user' ? 'User' : 'Virel'}: ${trimmed.slice(0, 600)}`);
  }

  // Combine recent user vents if the latest message is very brief, keeping latest first in focus
  const recentUsers = userMessagesBefore.slice(-3);
  const ventText = recentUsers.join('\n\n').slice(0, MAX_CONTEXT_LENGTH);
  const recentContext = transcriptLines.slice(-6).join('\n').slice(0, MAX_CONTEXT_LENGTH);

  return {
    ventText,
    replyText,
    recentContext,
  };
}

export function buildStudyHandoffPrompt(tasks: ActionPlanItem[]): string {
  const cleaned = tasks.filter((t) => t.title.trim().length > 0 || t.detail.trim().length > 0);
  if (cleaned.length === 0) {
    return 'I just stepped out of Safe Space and want a gentle, low-pressure study block. Help me pick one tiny topic to start with.';
  }
  const lines = cleaned.map((task, idx) => {
    const title = task.title.trim();
    const detail = task.detail.trim();
    if (detail && detail.toLowerCase() !== title.toLowerCase()) {
      return `${idx + 1}. ${title} — ${detail}`;
    }
    return `${idx + 1}. ${title || detail}`;
  });
  return `I turned my vent into a calm action plan in Safe Space. Help me tackle these study topics gently, one step at a time:\n\n${lines.join('\n')}`;
}

export function buildCreatorHandoffPrompt(tasks: ActionPlanItem[]): string {
  const cleaned = tasks.filter((t) => t.title.trim().length > 0 || t.detail.trim().length > 0);
  if (cleaned.length === 0) {
    return 'I just stepped out of Safe Space and want one low-pressure, doable video idea I can film in under 30 minutes.';
  }
  const lines = cleaned.map((task, idx) => {
    const title = task.title.trim();
    const detail = task.detail.trim();
    if (detail && detail.toLowerCase() !== title.toLowerCase()) {
      return `${idx + 1}. ${title} — ${detail}`;
    }
    return `${idx + 1}. ${title || detail}`;
  });
  return `I turned my vent into a calm action plan in Safe Space. Turn these video ideas into punchy hooks and a light, doable plan:\n\n${lines.join('\n')}`;
}
