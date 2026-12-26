import { formatLocalDateKey } from './engagementUtils.ts';

export const DAILY_FREE_LIMIT = 20;
export const DAILY_USAGE_STORAGE_KEY = 'virel.dailyUsage.v1';

export interface DailyUsageState {
  date: string; // YYYY-MM-DD in local time
  used: number;
}

function clampUsed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.min(DAILY_FREE_LIMIT, Math.floor(value));
}

export function safeLoadDailyUsage(
  raw: string | null,
  todayKey = formatLocalDateKey(),
): DailyUsageState {
  if (!raw) {
    return { date: todayKey, used: 0 };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<DailyUsageState>;
    if (!parsed || typeof parsed !== 'object' || parsed.date !== todayKey) {
      return { date: todayKey, used: 0 };
    }
    return {
      date: todayKey,
      used: clampUsed(parsed.used),
    };
  } catch {
    return { date: todayKey, used: 0 };
  }
}

export function getUsedFreeUsage(
  state: DailyUsageState,
  todayKey = formatLocalDateKey(),
): number {
  if (state.date !== todayKey) {
    return 0;
  }
  return clampUsed(state.used);
}

export function getRemainingFreeUsage(
  state: DailyUsageState,
  todayKey = formatLocalDateKey(),
): number {
  return Math.max(0, DAILY_FREE_LIMIT - getUsedFreeUsage(state, todayKey));
}

export function consumeFreeUsage(
  state: DailyUsageState,
  todayKey = formatLocalDateKey(),
): DailyUsageState {
  const currentUsed = getUsedFreeUsage(state, todayKey);
  return {
    date: todayKey,
    used: Math.min(DAILY_FREE_LIMIT, currentUsed + 1),
  };
}

export function formatFreeLimitLabel(remaining: number): string {
  const safe = Math.max(0, Math.min(DAILY_FREE_LIMIT, Math.floor(remaining)));
  return `${safe} / ${DAILY_FREE_LIMIT} free left`;
}

export function getMsUntilNextMidnight(now = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    50,
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}
