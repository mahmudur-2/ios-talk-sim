// The places, in the order of the bar (the truth for what is built; the design page is corrected from here). The seat (her, or the pen on Home) stands in the middle of them.
// ability: her side opens a place by naming it when the line opens. Not named: the place is closed. Teach is never closed: it says what she can do
// and where she ends, which is true on every day. See needs no name of its own: she takes a picture or a file from him (toss), and he asks about it aloud.
export const VERSION = 1;
export const PLACES = [
  { id: 'think', name: 'Think', ability: 'think' },
  { id: 'see', name: 'See', ability: 'toss' },
  { id: 'make', name: 'Make', ability: 'make' },
  { id: 'teach', name: 'Teach', ability: null },
] as const;
export type PlaceId = (typeof PLACES)[number]['id'];
export type Where = 'home' | PlaceId;
// What this build can open, whatever her side names: a place whose screens are not whole stays closed also on the day she names it. A name comes onto
// this list together with its screens and their tests (App.tsx gives the list to her.ts). toss: the place See, and the plus in his writing line; brain: who thinks
// for her, under her name; push and reminders: she rings his locked phone (push/rings.ts), or the phone does it by itself (push/later.ts), and what is ahead stands in Think; holds: what her hands
// made, on Home and in its place (shell/held.ts)
export const OPENS: readonly string[] = ['talk', 'history', 'toss', 'push', 'reminders', 'brain', 'holds', 'named'];
// What fills a place opens it as well: what her hands made (holds), what they found out, and what she reminds him of
const FILLS: { readonly [K in PlaceId]?: readonly string[] } = { think: ['holds', 'reminders'], make: ['holds'] };
export const opensBy = (id: PlaceId): readonly string[] => [...PLACES.flatMap((p) => (p.id === id && p.ability ? [p.ability] : [])), ...(FILLS[id] ?? [])];
export const closedTo = (can: readonly string[]): PlaceId[] => PLACES.filter((p) => p.ability && !opensBy(p.id).some((a) => can.includes(a))).map((p) => p.id);
