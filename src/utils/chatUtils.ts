import type { StoredAttachmentMeta } from './attachmentUtils';
import { sanitizeActionPlan, type CalmActionPlan } from './actionPlanUtils';

export type ChatMode = 'study' | 'creator' | 'safe';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  mode: ChatMode;
  error?: boolean;
  attachments?: StoredAttachmentMeta[];
  actionPlan?: CalmActionPlan;
}

export interface Conversation {
  id: string;
  title: string;
  mode: ChatMode;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface StarterPrompt {
  label: string;
  prompt: string;
}

export interface ModeQuickAction {
  label: string;
  prompt: string;
}

export interface ModeConfig {
  id: ChatMode;
  label: string;
  shortLabel: string;
  tagline: string;
  welcomeHeading: string;
  welcomeBody: string;
  placeholder: string;
  imageUrl: string;
  imageAlt: string;
  accentHex: string;
  accentButtonHex: string;
  accentHoverHex: string;
  tintBg: string;
  tintBorder: string;
  starterPrompts: StarterPrompt[];
  quickActions: ModeQuickAction[];
}

export const MAX_PROMPT_LENGTH = 8000;
export const STORAGE_KEY = 'stillmind.conversations.v1';

export const MODE_ORDER: ChatMode[] = ['study', 'creator', 'safe'];

export const MODE_CONFIGS: Record<ChatMode, ModeConfig> = {
  study: {
    id: 'study',
    label: 'Study Helper',
    shortLabel: 'Study',
    tagline: 'Simplify complex topics and test what sticks.',
    welcomeHeading: 'What are we making clear today?',
    welcomeBody:
      'Bring a dense chapter, a tricky equation, or any everyday question. I will explain it step by step and quiz you whenever you are ready.',
    placeholder: 'Ask to simplify a topic, quiz you, or answer anything...',
    imageUrl: '/src/assets/images/mode_study_helper_1798268201992.jpg',
    imageAlt: 'Open linen notebook beside herbal tea and morning window light',
    accentHex: '#56B8B3',
    accentButtonHex: '#247370',
    accentHoverHex: '#2B8581',
    tintBg: '#132325',
    tintBorder: '#214245',
    starterPrompts: [
      {
        label: 'Break down a concept',
        prompt: 'Explain how neural networks learn using a simple everyday analogy, then ask me 1 multiple-choice quiz question and wait for my answer.',
      },
      {
        label: 'Quiz me on biology',
        prompt: 'Quiz me on photosynthesis with 3 multiple-choice questions, asking only ONE question at a time. Wait for my answer before revealing it or sending the next question.',
      },
      {
        label: 'Study plan for an exam',
        prompt: 'Help me build a calm 5-day revision schedule for an upcoming history midterm without burning out.',
      },
    ],
    quickActions: [
      {
        label: 'Quiz me',
        prompt: 'Based on what we have discussed (or pick a fundamental concept if we are just starting), ask me ONE multiple-choice question (A–D) and wait for my answer before moving on.',
      },
      {
        label: 'Explain simpler',
        prompt: 'Could you explain that again in simpler, plain everyday English with one clear analogy?',
      },
      {
        label: 'Key takeaways',
        prompt: 'Summarize the key takeaways into 4 crisp bullet points I can copy into my notes.',
      },
    ],
  },
  creator: {
    id: 'creator',
    label: 'Creator Studio',
    shortLabel: 'Creator',
    tagline: 'Brainstorm hooks, scripts, and sharp content ideas.',
    welcomeHeading: 'What story do you want to shape?',
    welcomeBody:
      'Draft opening hooks, outline a short-form video, refine a newsletter angle, or ask any general question while you work.',
    placeholder: 'Share a topic, platform, hook idea, or general question...',
    imageUrl: '/src/assets/images/mode_creator_studio_1798268203223.jpg',
    imageAlt: 'Quiet sunlit desk with linen sketchbook, matte lamp, and microphone silhouette',
    accentHex: '#8CA4E0',
    accentButtonHex: '#425694',
    accentHoverHex: '#4E65AD',
    tintBg: '#161C2B',
    tintBorder: '#283452',
    starterPrompts: [
      {
        label: '5 scroll-stopping hooks',
        prompt: 'Give me 5 calm, curiosity-driven opening hooks for a 60-second video about building a morning routine that actually sticks.',
      },
      {
        label: 'Outline a YouTube video',
        prompt: 'Outline a 6-minute YouTube video titled "Why Studying Longer Stopped Working for Me" with hook, core beats, and B-roll ideas.',
      },
      {
        label: 'Repurpose one idea',
        prompt: 'Turn a single idea — "taking guilt-free rest days" — into a TikTok script, a carousel outline, and a newsletter intro.',
      },
    ],
    quickActions: [
      {
        label: 'Give me hooks',
        prompt: 'Give me 5 distinct opening hooks (first 3 seconds) for this idea using curiosity, contrast, and relatable storytelling.',
      },
      {
        label: 'Draft script',
        prompt: 'Turn this into a crisp 45–60 second spoken script with Hook, Core Points, B-roll cues, and a soft call to action.',
      },
      {
        label: 'Tighten tone',
        prompt: 'Rewrite this so it sounds natural, conversational, and effortless to read aloud on camera.',
      },
    ],
  },
  safe: {
    id: 'safe',
    label: 'Safe Space',
    shortLabel: 'Safe',
    tagline: 'A quiet, judgment-free corner to unpack stress.',
    welcomeHeading: 'Take a breath. No rush here.',
    welcomeBody:
      'You can vent about exams, creative pressure, comparison, or whatever is weighing on you—or simply ask anything on your mind.',
    placeholder: 'Share whatever is on your mind, at your own pace...',
    imageUrl: '/src/assets/images/mode_safe_space_1798268203192.jpg',
    imageAlt: 'Stone windowsill with eucalyptus sprig in stoneware vase and sheer breeze-lit curtain',
    accentHex: '#6DBB92',
    accentButtonHex: '#2E6A4E',
    accentHoverHex: '#377E5D',
    tintBg: '#13221C',
    tintBorder: '#224034',
    starterPrompts: [
      {
        label: 'Vent about overwhelm',
        prompt: 'I feel like I have too many deadlines piling up at once and I cannot seem to start on anything. Can I just talk it through?',
      },
      {
        label: 'Creative self-doubt',
        prompt: 'I spent hours on something I wanted to share, and now I am second-guessing whether it is even worth posting.',
      },
      {
        label: 'A quiet reset',
        prompt: 'My head feels noisy after a long day. Walk me through a gentle two-minute reflection to unwind.',
      },
    ],
    quickActions: [
      {
        label: 'Help me unpack this',
        prompt: 'Help me sort out what I am feeling right now without rushing to fix it.',
      },
      {
        label: 'Gentle grounding',
        prompt: 'Can you share a quick, gentle grounding exercise I can do right at my desk?',
      },
      {
        label: 'One small step',
        prompt: 'What is one tiny, low-pressure next step I could take today that feels manageable?',
      },
    ],
  },
};

export interface ValidationResult {
  valid: boolean;
  trimmed: string;
  error?: string;
}

export function validatePromptInput(text: string): ValidationResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, trimmed: '', error: 'Please write a message first.' };
  }
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: `Please keep your message under ${MAX_PROMPT_LENGTH.toLocaleString()} characters.`,
    };
  }
  return { valid: true, trimmed };
}

export function createId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function deriveConversationTitle(text: string, fallback = 'New conversation'): string {
  const cleaned = text.replace(/\s+/g, ' ').replace(/[#*`>_~]/g, '').trim();
  if (!cleaned) return fallback;
  const maxLen = 46;
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace > 20 ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[.,;:!?-]+$/, '')}…`;
}

export function createConversation(mode: ChatMode, now = Date.now()): Conversation {
  return {
    id: createId('conv'),
    title: 'New conversation',
    mode,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffSeconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function filterConversations(
  conversations: Conversation[],
  query: string,
  modeFilter: ChatMode | 'all' = 'all',
): Conversation[] {
  const normalized = query.trim().toLowerCase();
  return [...conversations]
    .filter((conv) => {
      if (modeFilter !== 'all' && conv.mode !== modeFilter) return false;
      if (!normalized) return true;
      if (conv.title.toLowerCase().includes(normalized)) return true;
      return conv.messages.some((msg) => msg.content.toLowerCase().includes(normalized));
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function buildConversationHistoryPayload(
  messages: ChatMessage[],
  maxMessages = 24,
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return messages
    .filter((msg) => !msg.error && msg.content.trim().length > 0)
    .slice(-maxMessages)
    .map((msg) => ({
      role: msg.role,
      content: msg.content.trim(),
    }));
}

export function exportConversationMarkdown(conversation: Conversation): string {
  const modeLabel = MODE_CONFIGS[conversation.mode].label;
  const dateStr = new Date(conversation.createdAt).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const header = `# ${conversation.title}\n\nMode: ${modeLabel} · Date: ${dateStr}\n\n---\n`;
  const body = conversation.messages
    .filter((m) => !m.error)
    .map((m) => `### ${m.role === 'user' ? 'You' : 'Virel'}\n\n${m.content.trim()}\n`)
    .join('\n');
  const footer = `\n---\n_AI companion — not a substitute for professional mental health advice._\n`;
  return `${header}\n${body}${footer}`;
}

export function safeLoadConversations(raw: string | null): Conversation[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validModes = new Set<string>(MODE_ORDER);
    return parsed
      .filter(
        (item): item is Conversation =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          validModes.has(item.mode) &&
          Array.isArray(item.messages) &&
          typeof item.createdAt === 'number' &&
          typeof item.updatedAt === 'number',
      )
      .map((conv) => ({
        ...conv,
        messages: conv.messages
          .filter(
            (m) =>
              m &&
              typeof m.id === 'string' &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              validModes.has(m.mode),
          )
          .map((m) => {
            if (m.actionPlan === undefined) return m;
            const cleanedPlan = sanitizeActionPlan(m.actionPlan);
            if (!cleanedPlan) {
              const { actionPlan: _ignored, ...rest } = m;
              return rest;
            }
            return { ...m, actionPlan: cleanedPlan };
          }),
      }));
  } catch {
    return [];
  }
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string };

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

const LATEX_SYMBOL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\\(?:triangle|Delta)\s*(?=[A-Za-z])|\\(?:triangle|Delta)\b/g, '△'],
  [/\\angle\s*(?=[A-Za-z0-9])|\\angle\b/g, '∠'],
  [/\\measuredangle\s*(?=[A-Za-z0-9])|\\measuredangle\b/g, '∡'],
  [/\\degree\b|\\circ\b/g, '°'],
  [/\\perp\b/g, '⊥'],
  [/\\parallel\b/g, '∥'],
  [/\\cong\b/g, '≅'],
  [/\\sim\b/g, '∼'],
  [/\\approx\b/g, '≈'],
  [/\\neq\b|\\ne\b/g, '≠'],
  [/\\leq\b|\\le\b/g, '≤'],
  [/\\geq\b|\\ge\b/g, '≥'],
  [/\\times\b/g, '×'],
  [/\\div\b/g, '÷'],
  [/\\pm\b/g, '±'],
  [/\\mp\b/g, '∓'],
  [/\\cdot\b/g, '·'],
  [/\\infty\b/g, '∞'],
  [/\\pi\b/g, 'π'],
  [/\\theta\b/g, 'θ'],
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\gamma\b/g, 'γ'],
  [/\\delta\b/g, 'δ'],
  [/\\lambda\b/g, 'λ'],
  [/\\mu\b/g, 'μ'],
  [/\\sigma\b/g, 'σ'],
  [/\\omega\b/g, 'ω'],
  [/\\Sigma\b/g, '∑'],
  [/\\sum\b/g, '∑'],
  [/\\int\b/g, '∫'],
  [/\\partial\b/g, '∂'],
  [/\\therefore\b/g, '∴'],
  [/\\because\b/g, '∵'],
  [/\\rightarrow\b|\\to\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\leftrightarrow\b/g, '↔'],
  [/\\Rightarrow\b|\\implies\b/g, '⇒'],
  [/\\Leftrightarrow\b|\\iff\b/g, '⇔'],
  [/\\in\b/g, '∈'],
  [/\\notin\b/g, '∉'],
  [/\\subset\b/g, '⊂'],
  [/\\cup\b/g, '∪'],
  [/\\cap\b/g, '∩'],
  [/\\emptyset\b/g, '∅'],
  [/\\left\s*([([|{])/g, '$1'],
  [/\\right\s*([)\]|}])/g, '$1'],
  [/\\quad\b|\\qquad\b/g, ' '],
  [/\\[,;:!]/g, ' '],
];

function toUnicodeScript(value: string, map: Record<string, string>): string | null {
  let result = '';
  for (const ch of value) {
    if (!(ch in map)) return null;
    result += map[ch];
  }
  return result;
}

function normalizeLatexSegment(raw: string): string {
  let text = raw;

  // Strip stray XML-like math/latex wrapper tags
  text = text.replace(/<\/?(?:math|latex|equation)>/gi, '');

  // Unwrap display/inline LaTeX delimiters while leaving currency amounts like "$5 and $10" untouched
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, '$1');
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, '$1');
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, '$1');
  text = text.replace(/\$([^$\n]+?)\$/g, (full, inner: string) => {
    const trimmed = inner.trim();
    const looksLikeMath =
      /\\[a-zA-Z]+|[=^_{}<>+\-×÷]|^[a-zA-Z0-9\s.,()/'°△∠]+$/.test(trimmed) &&
      !/^\d+(?:[.,]\d+)?(?:\s+(?:and|or|to|per|a|each|more|less)\b)/i.test(trimmed);
    const hasLetterOrCommand = /[a-zA-Z\\=^_△∠°×÷≤≥≠≈]/.test(trimmed);
    return looksLikeMath && hasLetterOrCommand ? trimmed : full;
  });

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \operatorname{...}
  for (let pass = 0; pass < 2; pass += 1) {
    text = text.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|underline|overline)\{([^{}]+)\}/g, '$1');
  }

  // Convert \frac{a}{b} and \dfrac{a}{b} into clean readable division/fractions
  for (let pass = 0; pass < 2; pass += 1) {
    text = text.replace(/\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_m, num: string, den: string) => {
      const n = num.trim();
      const d = den.trim();
      if (n === '1' && d === '2') return '½';
      if (n === '1' && d === '4') return '¼';
      if (n === '3' && d === '4') return '¾';
      const nWrap = /[+\-\s]/.test(n) ? `(${n})` : n;
      const dWrap = /[+\-\s]/.test(d) ? `(${d})` : d;
      return `${nWrap}/${dWrap}`;
    });
  }

  // Convert \sqrt{x} into √(x) or √x
  text = text.replace(/\\sqrt\{([^{}]+)\}/g, (_m, inner: string) => {
    const trimmed = inner.trim();
    return /^[a-zA-Z0-9πθ]+$/.test(trimmed) ? `√${trimmed}` : `√(${trimmed})`;
  });

  // Convert degree superscripts before general superscripts
  text = text.replace(/\^\s*\{\s*(?:\\circ|\\degree|°)\s*\}/g, '°');
  text = text.replace(/\^\s*(?:\\circ|\\degree|°)/g, '°');

  // Replace common LaTeX commands with standard Unicode math symbols
  for (const [pattern, replacement] of LATEX_SYMBOL_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  // Convert simple superscripts & subscripts into Unicode where available
  text = text.replace(/\^\{([^{}]+)\}/g, (_m, inner: string) => {
    const converted = toUnicodeScript(inner.trim(), SUPERSCRIPT_MAP);
    return converted ?? `^(${inner.trim()})`;
  });
  text = text.replace(/\^([0-9ni])/g, (_m, ch: string) => SUPERSCRIPT_MAP[ch] ?? `^${ch}`);

  text = text.replace(/_\{([^{}]+)\}/g, (_m, inner: string) => {
    const converted = toUnicodeScript(inner.trim(), SUBSCRIPT_MAP);
    return converted ?? `_${inner.trim()}`;
  });
  text = text.replace(/([a-zA-Z])_([0-9])(?![a-zA-Z0-9])/g, (_m, base: string, digit: string) => {
    return `${base}${SUBSCRIPT_MAP[digit] ?? `_${digit}`}`;
  });

  return text;
}

/**
 * Cleans stray raw LaTeX math syntax and math wrapper tags into standard Unicode
 * symbols while leaving inline backtick code spans untouched.
 */
export function normalizeMathAndMarkup(text: string): string {
  if (!text || (!text.includes('\\') && !text.includes('$') && !text.includes('^') && !text.includes('_') && !text.includes('<'))) {
    return text;
  }
  const segments = text.split(/(`[^`]+`)/g);
  return segments
    .map((segment, index) => (index % 2 === 1 ? segment : normalizeLatexSegment(segment)))
    .join('');
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // Fenced code block (preserved verbatim without math normalization)
    const codeMatch = line.match(/^```(\w*)\s*$/);
    if (codeMatch) {
      const language = codeMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence if present
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = Math.min(4, Math.max(1, headingMatch[1].length)) as 1 | 2 | 3 | 4;
      blocks.push({
        type: 'heading',
        level,
        text: normalizeMathAndMarkup(headingMatch[2].trim()),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(normalizeMathAndMarkup(lines[i].replace(/^\s*>\s?/, '')));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(normalizeMathAndMarkup(lines[i].replace(/^\s*[-*•]\s+/, '').trim()));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(normalizeMathAndMarkup(lines[i].replace(/^\s*\d+[.)]\s+/, '').trim()));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim())
    ) {
      paraLines.push(normalizeMathAndMarkup(lines[i]));
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
    }
  }

  return blocks;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface BreathPhase {
  label: 'Inhale slowly' | 'Hold gently' | 'Exhale softly';
  secondsLeft: number;
  progress: number;
  cycle: number;
  totalCycles: number;
  scale: number;
}

export const BREATH_INHALE_SEC = 4;
export const BREATH_HOLD_SEC = 4;
export const BREATH_EXHALE_SEC = 6;
export const BREATH_CYCLE_SEC = BREATH_INHALE_SEC + BREATH_HOLD_SEC + BREATH_EXHALE_SEC;
export const BREATH_TOTAL_CYCLES = 4;

export function getBreathPhase(elapsedSeconds: number): BreathPhase {
  const safeElapsed = Math.max(0, elapsedSeconds);
  const cycleIndex = Math.min(BREATH_TOTAL_CYCLES - 1, Math.floor(safeElapsed / BREATH_CYCLE_SEC));
  const inCycle = safeElapsed % BREATH_CYCLE_SEC;

  if (inCycle < BREATH_INHALE_SEC) {
    const p = inCycle / BREATH_INHALE_SEC;
    return {
      label: 'Inhale slowly',
      secondsLeft: Math.ceil(BREATH_INHALE_SEC - inCycle),
      progress: p,
      cycle: cycleIndex + 1,
      totalCycles: BREATH_TOTAL_CYCLES,
      scale: 0.78 + p * 0.32,
    };
  }
  if (inCycle < BREATH_INHALE_SEC + BREATH_HOLD_SEC) {
    const held = inCycle - BREATH_INHALE_SEC;
    return {
      label: 'Hold gently',
      secondsLeft: Math.ceil(BREATH_HOLD_SEC - held),
      progress: held / BREATH_HOLD_SEC,
      cycle: cycleIndex + 1,
      totalCycles: BREATH_TOTAL_CYCLES,
      scale: 1.1,
    };
  }
  const exhaled = inCycle - BREATH_INHALE_SEC - BREATH_HOLD_SEC;
  const p = exhaled / BREATH_EXHALE_SEC;
  return {
    label: 'Exhale softly',
    secondsLeft: Math.ceil(BREATH_EXHALE_SEC - exhaled),
    progress: p,
    cycle: cycleIndex + 1,
    totalCycles: BREATH_TOTAL_CYCLES,
    scale: 1.1 - p * 0.32,
  };
}
