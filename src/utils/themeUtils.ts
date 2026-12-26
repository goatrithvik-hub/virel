export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'virel.theme.v1';

export function safeLoadTheme(raw: string | null): ThemeMode {
  return raw === 'light' ? 'light' : 'dark';
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function getModeCssVars(mode: 'study' | 'creator' | 'safe' | 'image' | 'video') {
  const tokenKey = mode === 'image' ? 'video' : mode;
  return {
    accent: `var(--v-${tokenKey}-accent)`,
    button: `var(--v-${tokenKey}-btn)`,
    tintBg: `var(--v-${tokenKey}-tint)`,
    tintBorder: `var(--v-${tokenKey}-tint-border)`,
  };
}
