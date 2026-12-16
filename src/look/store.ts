// Synchronous theme store (slice 2, goal 3): reads the chosen ThemeId before the first JS render so the app
// starts in the chosen theme with zero flash, and persists both the id and light/dark page colours synchronously
// for native UserDefaults (with-first-frame.js) plus optional file fallback. Pure TypeScript, zero RN imports.
import { FIRST_THEME, THEMES, THEME_IDS } from './themes.ts';
import type { Mode, ThemeId } from './themes.ts';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

// what he chose: a theme, dark until he chooses light himself (the phone's own light mode does not change it: app.json's
// userInterfaceStyle is dark). Kept as "<id>" (dark) or "<id>:light"
export type Look = { id: ThemeId; mode: Mode };
const FIRST_LOOK: Look = { id: FIRST_THEME, mode: 'dark' };
export function parseLook(value: unknown): Look | null {
  const [id, mode, more] = typeof value === 'string' ? value.trim().split(':') : [];
  return isThemeId(id) && more === undefined && (mode === undefined || mode === 'light') ? { id, mode: mode ?? 'dark' } : null;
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
  function read(): Look {
    try {
      const fromPrimary = parseLook(primary?.getTheme());
      if (fromPrimary) return fromPrimary;
    } catch { /* fall through to secondary or FIRST_LOOK */ }
    try {
      const fromSecondary = parseLook(secondary?.readSync());
      if (fromSecondary) return fromSecondary;
    } catch { /* fall through to FIRST_LOOK */ }
    return FIRST_LOOK;
  }

  function save(look: Look): Look {
    const { id, mode } = look, value = mode === 'light' ? `${id}:light` : id;
    const page = THEMES[id].color[mode].page;   // one colour for both of the phone's modes: the first frame is the mode he chose
    try {
      primary?.setTheme(value, page, page, mode);
    } catch { /* ignore native storage error if unavailable */ }
    try {
      secondary?.writeSync(value);
    } catch { /* ignore file fallback error */ }
    return look;
  }

  return { read, save };
}

export type ThemeStore = ReturnType<typeof makeThemeStore>;
