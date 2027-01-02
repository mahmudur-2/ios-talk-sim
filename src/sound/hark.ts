// src/sound/hark.ts: the phone hears her name by itself ("Hey" and her name) and begins a talk, for as long as he lets it. The native piece hears (modules/sound: Hark.swift, HarkEar.swift); this side
// keeps his choice and says what is true now.
// - He alone switches it on, in the app, and it stays as he set it. It begins only while the app is in front: an iPhone lets none begin to hear behind a locked screen.
// - It is offered only where the phone has what it needs and her server knows what such a talk is (`named`): anybody in the room can say her name, so a talk that began behind a locked screen is one that
//   others can hear, until he unlocks the phone. That is her server's to keep; the phone says how the talk began, and when it was unlocked.
// - She may have misheard. The first words that her own ear at home writes down begin with her name, or the talk is over before she says a word (saysName).
export type Rests = 'talk' | 'battery' | 'away' | 'touch';
export type HarkNative = {
  harkCan?(): boolean;
  hark?(on: boolean, lost: string): Promise<string>;                       // ok, off, none (not in this app), microphone (refused). lost: what a notice says when it cannot hear any more while the app is not in front
  addListener?(name: 'called' | 'harks' | 'unlocked', f: (e: { locked?: boolean; front?: boolean; rests?: string | null }) => void): { remove(): void };
};
export type Called = { locked: boolean; sure?: boolean };                  // sure: he pressed a button, and nobody may have misheard (outside/port.ts)
// on: he lets it; rests: why it does not hear now (null: it hears). In a talk he sees the talk, and nothing else need be said
export type HarkIs = { on: boolean; rests: Rests | 'microphone' | 'begins' | null };
export type Hark = {
  now(): HarkIs | null;                                                     // null: there is no such ear here
  turn(on: boolean): void;
  offered(yes: boolean): void;                                              // her server knows of it
  watch(f: () => void): void;
  calls(f: (by: Called) => void, unlocked: () => void): void;
};
const RESTS: readonly Rests[] = ['talk', 'battery', 'away', 'touch'];

export function makeHark(native: HarkNative | null, keeps: { read(): boolean; write(on: boolean): void }, lost = ''): Hark | undefined {
  if (!native?.hark || !native.addListener || !native.harkCan?.()) return undefined;
  const hark = native.hark;
  let on = false, offers = false, rests: HarkIs['rests'] = 'begins', tell = () => {}, call = (_: Called) => {}, opened = () => {}, wish = 0;
  const goes = async (to: boolean) => {
    if (to === on) return;
    on = to; rests = 'begins'; tell();
    const n = ++wish;
    let is = 'none';
    try { is = await hark(to, lost); } catch { /* as if the phone had no such ear */ }
    if (n !== wish || !to) return;
    if (is === 'microphone') { rests = 'microphone'; on = false; tell(); } else if (is !== 'ok') { on = false; tell(); }
  };
  native.addListener('harks', (e) => { if (!on) return; rests = RESTS.find((r) => r === e.rests) ?? null; tell(); });
  native.addListener('called', (e) => { if (on && offers) call({ locked: e.locked === true }); });
  native.addListener('unlocked', () => opened());
  return {
    now: () => (offers ? { on: on || rests === 'microphone', rests: on || rests === 'microphone' ? rests : null } : null),
    turn: (to) => { keeps.write(to); void goes(to); },
    offered: (yes) => { if (yes === offers) return; offers = yes; tell(); void goes(yes && keeps.read()); },
    watch: (f) => { tell = f; },
    calls: (f, unlocked) => { call = f; opened = unlocked; },
  };
}

// Her ear at home writes her name in many ways: as it is, as another name that sounds like it, or as a word. So one of the first words has to sound like it, no more: the same first letter, and the letters that are
// heard (no vowels, no doubles) in the same order. The word of greeting may have grown together with it ("Yo" and her name written as one). Right behind "Hey" less is enough, for the phone has heard her name by
// itself already and this is the second witness: a word that begins like it, or one that rhymes with it. From across a room that is 33 of 48 voices and not 24, and in hundreds of his lines no other one (Jan 2)
const bones = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '').replace(/(?!^)[aeiouyh]/g, '').replace(/(.)\1+/g, '$1');
const PLAIN = 'li(?:ke|sten|ttle|ve)|let|look|lots?\\b|lad|las|late|long|lov|man\\b|may|me\\b|mis|mom|more|most|much|my\\b';                 // what people say behind "Hey" that is no name: eight times in 18 hours of shows
const GREETS = ['yo', 'hey', 'hay', 'hi', 'he', 'ha', 'oh', 'o', 'a', 'e'];
export const saysName = (text: string, name: string): boolean => text.toLowerCase().trim().split(/\s+/).slice(0, 4).map((w) => w.replace(/[^a-z]/g, ''))
  .some((w) => [w, ...GREETS.filter((g) => w.startsWith(g + name.slice(0, 1).toLowerCase())).map((g) => w.slice(g.length))].some((x) => bones(x) === bones(name)))
  || new RegExp(`^\\W*(?:hey|hay|hi)\\W+(?!${PLAIN})(?:${name.slice(0, 1)}[aeiouy]\\w*|[a-z]?[iey]+${bones(name).slice(1)}+[ao]h?)\\b`, 'i').test(text);
