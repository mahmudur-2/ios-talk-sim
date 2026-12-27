// Every way of writing on the glass, once: whose letters, how large, on which line, in which colour. A screen names the hand and types no
// size. Hers is one family in every look, and nothing else is ever written in it. The list is the truth for what is built; the design page
// is corrected from here.
import { DRESS, HER_LETTERS } from './dress.ts';
import type { Colors, ThemeId } from './themes.ts';

export const VERSION = 1;
type Hand = {
  by: 'her' | 'look' | 'number';                         // her letters, the look's own, or the look's numbers
  size: number; line: number; weight?: '400' | '500' | '600' | '700';
  track?: number;                                        // in em
  colour: keyof Colors;
  label?: true;                                          // the small label: capitals, in the look's own way
  still?: true;                                          // keeps its size when the phone asks for larger letters
};
export const HANDS = {
  // hers
  name: { by: 'her', size: 16, line: 22, track: 0.01, colour: 'sub' },                // her name on Home
  says: { by: 'her', size: 26, line: 34, track: -0.008, colour: 'ink' },              // her sentence on Home, the first line of a place
  more: { by: 'her', size: 17, line: 24, colour: 'sub' },                             // her second sentence
  older: { by: 'her', size: 20, line: 27, colour: 'ink' },                            // an older line of a talk; a line of what she holds
  inside: { by: 'her', size: 22, line: 30, colour: 'ink' },                           // her sentences inside a thing and on the page about her
  title: { by: 'her', size: 31, line: 36, track: -0.012, colour: 'ink' },             // the title of a thing
  // the look's
  his: { by: 'look', size: 16, line: 22, colour: 'sub' },                             // his words as she heard them
  earlier: { by: 'look', size: 16, line: 22, colour: 'sub' },                         // his lines in the earlier talk
  clean: { by: 'look', size: 17, line: 26, colour: 'ink' },                           // his own words, clean
  body: { by: 'look', size: 17, line: 24, colour: 'ink' },                            // his words to be; what he writes
  strong: { by: 'look', size: 17, line: 23, weight: '600', track: -0.01, colour: 'ink' },
  quiet: { by: 'look', size: 15, line: 21, colour: 'sub' },
  night: { by: 'look', size: 15, line: 20, weight: '500', colour: 'ink' },             // which of his nights; the small pill "Let go. Undo"
  caption: { by: 'look', size: 13, line: 18, weight: '500', colour: 'sub' },
  button: { by: 'look', size: 16, line: 20, weight: '600', colour: 'ink', still: true },
  pill: { by: 'look', size: 15, line: 20, weight: '600', colour: 'onSignal', still: true },   // his yes, where nothing of his leaves
  choice: { by: 'look', size: 14, line: 20, weight: '600', colour: 'sub', still: true },   // one word of a row of states
  small: { by: 'look', size: 13, line: 18, weight: '600', colour: 'sub', still: true },    // two small words under a line
  label: { by: 'look', size: 12, line: 16, colour: 'sub', label: true, still: true },
  number: { by: 'number', size: 15, line: 20, colour: 'sub' },
} as const satisfies Record<string, Hand>;
export type HandId = keyof typeof HANDS;

// what a family needs to look like itself: Nunito is lighter to the eye, and Zinc writes its small things in a typewriter's letters
const STRONG: Record<string, '600' | '700'> = { Nunito: '700' };
const LABEL: Record<string, { font?: string; weight: '500' | '600' | '800'; track: number }> = {
  Manrope: { weight: '600', track: 0.08 }, Inter: { weight: '600', track: 0.05 }, Nunito: { weight: '800', track: 0.06 }, Geist: { font: 'JetBrains Mono', weight: '500', track: 0.06 },
};
const NUMBERS: Record<ThemeId, readonly [font: string, weight: '400' | '700']> = {
  nightblue: ['Manrope', '400'], peach: ['Manrope', '400'], bluehour: ['Manrope', '400'], clean: ['JetBrains Mono', '400'], zinc: ['JetBrains Mono', '400'], orbit: ['Nunito', '700'], bloom: ['Nunito', '400'], dusk: ['Nunito', '400'],
};

// hers is cut for three sizes (assets/letters): what is small stands wider and stronger, what is large is finer
const cut = (size: number) => HER_LETTERS + (size < 18 ? ' Small' : size < 24 ? '' : ' Large');
// a hand as a text style. In Lavender Dusk everything she says is written in italics
export function styleOf(theme: ThemeId, id: HandId, colours: Colors) {
  const h: Hand = HANDS[id], family = (DRESS[theme] ?? DRESS.nightblue!).letters, base = { fontSize: h.size, lineHeight: h.line, color: colours[h.colour] };
  if (h.by === 'her') return { ...base, fontFamily: cut(h.size), fontWeight: '400' as const, letterSpacing: (h.track ?? 0) * h.size, ...(theme === 'dusk' ? { fontStyle: 'italic' as const } : {}) };
  if (h.by === 'number') return { ...base, fontFamily: NUMBERS[theme][0], fontWeight: NUMBERS[theme][1], fontVariant: ['tabular-nums' as const] };
  if (h.label) { const l = LABEL[family] ?? LABEL.Manrope; return { ...base, fontFamily: l.font ?? family, fontWeight: l.weight, letterSpacing: l.track * h.size, textTransform: 'uppercase' as const }; }
  return { ...base, fontFamily: family, fontWeight: h.weight === '600' ? STRONG[family] ?? '600' : h.weight ?? '400', letterSpacing: (h.track ?? 0) * h.size };
}
