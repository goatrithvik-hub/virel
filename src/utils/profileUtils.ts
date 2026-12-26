import type { ChatMode } from './chatUtils';

export type VibeOption = 'chill' | 'direct' | 'hype' | 'gentle';

export interface UserProfile {
  name: string;
  role: string;
  vibe: VibeOption;
  goals: string;
  updatedAt?: number;
}

export interface VibeConfig {
  id: VibeOption;
  label: string;
  description: string;
}

export const PROFILE_STORAGE_KEY = 'virel.profile.v1';
export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'virel.sidebarCollapsed.v1';
export const MAX_PROFILE_NAME = 60;
export const MAX_PROFILE_ROLE = 80;
export const MAX_PROFILE_GOALS = 400;

export const VIBE_OPTIONS: VibeConfig[] = [
  {
    id: 'chill',
    label: 'Chill & Emoji-rich',
    description: 'Relaxed, warm, friendly with natural emojis',
  },
  {
    id: 'direct',
    label: 'Direct & Focused',
    description: 'Crisp, structured, straight to the point',
  },
  {
    id: 'hype',
    label: 'Hype & Energetic',
    description: 'Upbeat, punchy, motivating with bold energy',
  },
  {
    id: 'gentle',
    label: 'Calm & Gentle',
    description: 'Soft, unhurried, reassuring and warm',
  },
];

const VALID_VIBES = new Set<VibeOption>(['chill', 'direct', 'hype', 'gentle']);

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  role: '',
  vibe: 'chill',
  goals: '',
};

export function sanitizeUserProfile(raw: Partial<UserProfile> | null | undefined): UserProfile {
  const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0, MAX_PROFILE_NAME) : '';
  const role = typeof raw?.role === 'string' ? raw.role.trim().slice(0, MAX_PROFILE_ROLE) : '';
  const goals = typeof raw?.goals === 'string' ? raw.goals.trim().slice(0, MAX_PROFILE_GOALS) : '';
  const vibe: VibeOption =
    typeof raw?.vibe === 'string' && VALID_VIBES.has(raw.vibe as VibeOption)
      ? (raw.vibe as VibeOption)
      : 'chill';
  const updatedAt = typeof raw?.updatedAt === 'number' ? raw.updatedAt : undefined;
  return {
    name,
    role,
    vibe,
    goals,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export function safeLoadProfile(raw: string | null): UserProfile {
  if (!raw) return { ...DEFAULT_PROFILE };
  try {
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROFILE };
    return sanitizeUserProfile(parsed);
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function hasSavedProfile(profile: UserProfile): boolean {
  return Boolean(
    profile.name.trim() ||
      profile.role.trim() ||
      profile.goals.trim() ||
      profile.vibe !== 'chill',
  );
}

export function getFirstName(fullName: string): string {
  const cleaned = fullName.trim();
  if (!cleaned) return '';
  return cleaned.split(/\s+/)[0] || '';
}

export function getPersonalizedHeading(
  profile: UserProfile,
  mode: ChatMode,
  fallback: string,
): string {
  const first = getFirstName(profile.name);
  if (!first) return fallback;
  if (mode === 'study') return `Hey ${first}, what are we making clear today?`;
  if (mode === 'creator') return `Ready to create, ${first}?`;
  return `Take a breath, ${first}. No rush here.`;
}

export function buildPersonalizationPayload(profile: UserProfile): {
  name?: string;
  role?: string;
  vibe: VibeOption;
  goals?: string;
} {
  const cleaned = sanitizeUserProfile(profile);
  return {
    ...(cleaned.name ? { name: cleaned.name } : {}),
    ...(cleaned.role ? { role: cleaned.role } : {}),
    vibe: cleaned.vibe,
    ...(cleaned.goals ? { goals: cleaned.goals } : {}),
  };
}
