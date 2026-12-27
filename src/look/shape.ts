// The corners of each look: of a sheet, of a block in it, of a button (999: round ends). The list is the truth for what is built; the
// design page is corrected from here.
import type { ThemeId } from './themes.ts';

export const VERSION = 1;
export const SHAPE: Record<ThemeId, { sheet: number; block: number; button: number }> = {
  nightblue: { sheet: 28, block: 20, button: 999 },
  clean: { sheet: 16, block: 12, button: 12 },
  peach: { sheet: 28, block: 20, button: 999 },
  bluehour: { sheet: 28, block: 22, button: 999 },
  zinc: { sheet: 12, block: 12, button: 8 },
  orbit: { sheet: 22, block: 0, button: 999 },
  bloom: { sheet: 32, block: 24, button: 999 },
  dusk: { sheet: 32, block: 24, button: 999 },
};
