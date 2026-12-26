export type MoodId = 'calm' | 'overwhelmed' | 'drained' | 'motivated';

export interface StudyStreakState {
  count: number;
  lastActiveDate: string | null; // YYYY-MM-DD in local time
}

export interface ExamCountdownState {
  label: string;
  date: string; // YYYY-MM-DD
}

export interface DailyMoodState {
  mood: MoodId;
  date: string; // YYYY-MM-DD
  updatedAt: number;
}

export interface MoodOption {
  id: MoodId;
  emoji: string;
  label: string;
  response: string;
  chatPrompt: string;
}

export interface CreatorChip {
  id: string;
  emoji: string;
  label: string;
  prompt: string;
}

export const STUDY_STREAK_STORAGE_KEY = 'virel.studyStreak.v1';
export const EXAM_COUNTDOWN_STORAGE_KEY = 'virel.examCountdown.v1';
export const DAILY_MOOD_STORAGE_KEY = 'virel.dailyMood.v1';
export const MAX_EXAM_LABEL_LENGTH = 48;

export const MOOD_OPTIONS: MoodOption[] = [
  {
    id: 'calm',
    emoji: '😊',
    label: 'Calm',
    response: 'Love seeing you steady today — let’s protect that quiet clarity.',
    chatPrompt: 'I am feeling calm today. Help me do a gentle reflection to stay grounded and focused.',
  },
  {
    id: 'overwhelmed',
    emoji: '😵‍💫',
    label: 'Overwhelmed',
    response: 'You don’t have to solve everything at once. Let’s take one slow breath together.',
    chatPrompt: 'I am feeling overwhelmed right now. Help me unpack what is piling up and pick one gentle next step.',
  },
  {
    id: 'drained',
    emoji: '🔋',
    label: 'Drained',
    response: 'Low energy is a real signal, not a failure. Give yourself permission to go softly.',
    chatPrompt: 'I am feeling drained and low on energy today. What is a gentle way to rest without guilt?',
  },
  {
    id: 'motivated',
    emoji: '🔥',
    label: 'Motivated',
    response: 'That spark feels good! Let’s channel it cleanly without burning out.',
    chatPrompt: 'I am feeling motivated today. Help me turn this energy into a calm, realistic plan.',
  },
];

export const CREATOR_PROMPT_CHIPS: CreatorChip[] = [
  {
    id: 'reel-script',
    emoji: '🎬',
    label: '30s Reel Script',
    prompt:
      'Write a punchy 30-second Reel/Short script with a scroll-stopping first-3-second hook, tight spoken beats, B-roll cues, and a soft call to action. First ask me my topic or pick a sharp relatable creator topic if I want to start right away!',
  },
  {
    id: 'hook-scorer',
    emoji: '📺',
    label: 'YouTube Hook Scorer',
    prompt:
      'Be my YouTube Hook Scorer! Ask me to paste my opening hook (or video title + first 2 lines), then tell me how you will score it on Curiosity, Clarity, Stakes, and Pacing out of 10 with 3 upgraded rewrites.',
  },
  {
    id: 'viral-ideas',
    emoji: '⚡',
    label: 'Viral Ideas',
    prompt:
      'Give me 5 high-retention, scroll-stopping content ideas with bold titles, 3-second opening hooks, and thumbnail angles. Mix curiosity, contrarian, and relatable storytelling formats.',
  },
];

export function formatLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDateKey(dateKey: string): Date | null {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number | null {
  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  if (!from || !to) return null;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function safeLoadStudyStreak(raw: string | null): StudyStreakState {
  if (!raw) return { count: 0, lastActiveDate: null };
  try {
    const parsed = JSON.parse(raw) as Partial<StudyStreakState>;
    const count =
      typeof parsed?.count === 'number' && Number.isFinite(parsed.count) && parsed.count >= 0
        ? Math.floor(parsed.count)
        : 0;
    const lastActiveDate =
      typeof parsed?.lastActiveDate === 'string' && parseLocalDateKey(parsed.lastActiveDate)
        ? parsed.lastActiveDate
        : null;
    if (!lastActiveDate || count === 0) {
      return { count: 0, lastActiveDate: null };
    }
    return { count, lastActiveDate };
  } catch {
    return { count: 0, lastActiveDate: null };
  }
}

export function getEffectiveStreakCount(
  state: StudyStreakState,
  todayKey = formatLocalDateKey(),
): { count: number; loggedToday: boolean } {
  if (!state.lastActiveDate || state.count <= 0) {
    return { count: 0, loggedToday: false };
  }
  const gap = diffDaysBetweenKeys(state.lastActiveDate, todayKey);
  if (gap === null) {
    return { count: 0, loggedToday: false };
  }
  if (gap === 0) {
    return { count: state.count, loggedToday: true };
  }
  if (gap === 1) {
    return { count: state.count, loggedToday: false };
  }
  // Future clock skew or missed > 1 day resets display gracefully
  return { count: 0, loggedToday: false };
}

export function recordStudyActivity(
  state: StudyStreakState,
  todayKey = formatLocalDateKey(),
): StudyStreakState {
  if (state.lastActiveDate === todayKey && state.count > 0) {
    return state;
  }
  if (state.lastActiveDate) {
    const gap = diffDaysBetweenKeys(state.lastActiveDate, todayKey);
    if (gap === 1) {
      return { count: state.count + 1, lastActiveDate: todayKey };
    }
  }
  return { count: 1, lastActiveDate: todayKey };
}

export function safeLoadExamCountdown(raw: string | null): ExamCountdownState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ExamCountdownState>;
    const date = typeof parsed?.date === 'string' ? parsed.date.trim() : '';
    if (!parseLocalDateKey(date)) return null;
    const label =
      typeof parsed?.label === 'string'
        ? parsed.label.trim().slice(0, MAX_EXAM_LABEL_LENGTH)
        : '';
    return { label, date };
  } catch {
    return null;
  }
}

export function getExamCountdownDisplay(
  countdown: ExamCountdownState | null,
  todayKey = formatLocalDateKey(),
): { text: string; daysLeft: number; isPast: boolean; isToday: boolean } | null {
  if (!countdown) return null;
  const daysLeft = diffDaysBetweenKeys(todayKey, countdown.date);
  if (daysLeft === null) return null;

  const suffix = countdown.label ? ` · ${countdown.label}` : '';
  if (daysLeft === 0) {
    return { text: `Exam today${suffix}`, daysLeft: 0, isPast: false, isToday: true };
  }
  if (daysLeft === 1) {
    return { text: `1 day left${suffix}`, daysLeft: 1, isPast: false, isToday: false };
  }
  if (daysLeft > 1) {
    return { text: `${daysLeft} days left${suffix}`, daysLeft, isPast: false, isToday: false };
  }
  const ago = Math.abs(daysLeft);
  return {
    text: `${ago === 1 ? '1 day ago' : `${ago} days ago`}${suffix}`,
    daysLeft,
    isPast: true,
    isToday: false,
  };
}

const VALID_MOODS = new Set<MoodId>(['calm', 'overwhelmed', 'drained', 'motivated']);

export function safeLoadDailyMood(
  raw: string | null,
  todayKey = formatLocalDateKey(),
): DailyMoodState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DailyMoodState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.mood !== 'string' || !VALID_MOODS.has(parsed.mood as MoodId)) return null;
    if (parsed.date !== todayKey) return null;
    return {
      mood: parsed.mood as MoodId,
      date: todayKey,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function getMoodOption(id: MoodId): MoodOption {
  return MOOD_OPTIONS.find((m) => m.id === id) ?? MOOD_OPTIONS[0];
}
