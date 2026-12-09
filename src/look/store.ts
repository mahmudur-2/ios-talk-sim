// Synchronous theme store (slice 2, goal 3): reads the chosen ThemeId before the first JS render so the app
// starts in the chosen theme with zero flash, and persists both the id and light/dark page colours synchronously
// for native UserDefaults (with-first-frame.js) plus optional file fallback. Pure TypeScript, zero RN imports.
import { FIRST_THEME, THEMES, THEME_IDS } from './themes.ts';
import type { Mode, ThemeId } from './themes.ts';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

export function resolveMode(id: ThemeId, scheme: string | null | undefined): Mode {
  return scheme === 'light' || scheme === 'dark' ? scheme : THEMES[id].home;
}

export type ThemeBacking = {
  getTheme(): string | null;
  setTheme(id: string, lightHex: string, darkHex: string, home?: Mode): void;
};

export type TextBacking = {
  readSync(): string | null;
  writeSync(value: string): void;
};

export function makeThemeStore(primary?: ThemeBacking | null, secondary?: TextBacking | null) {
  function read(): ThemeId {
    try {
      const fromPrimary = primary?.getTheme()?.trim();
      if (isThemeId(fromPrimary)) return fromPrimary;
    } catch { /* fall through to secondary or FIRST_THEME */ }
    try {
      const fromSecondary = secondary?.readSync()?.trim();
      if (isThemeId(fromSecondary)) return fromSecondary;
    } catch { /* fall through to FIRST_THEME */ }
    return FIRST_THEME;
  }

  function save(id: ThemeId): ThemeId {
    const valid = isThemeId(id) ? id : FIRST_THEME;
    const theme = THEMES[valid];
    try {
      primary?.setTheme(valid, theme.color.light.page, theme.color.dark.page, theme.home);
    } catch { /* ignore native storage error if unavailable */ }
    try {
      secondary?.writeSync(valid);
    } catch { /* ignore file fallback error */ }
    return valid;
  }

  return { read, save };
}

export type ThemeStore = ReturnType<typeof makeThemeStore>;
