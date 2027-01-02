// What every screen can ask of the whole: what is true of her now, where he is, and what lies over it. A screen is given no props; it takes
// what it needs from the hooks at the end of this file and from useLook().
import { createContext, useContext, useState } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { sheet } from '../look/measures.ts';
import type { Where } from '../look/places.ts';
import type { Phone } from '../phone/port.ts';
import type { Fly } from './Fly.tsx';
import type { Her, Now } from './her.ts';
import type { Exchange } from './home/exchange.ts';

// one thing at a time lies over a page: the earlier talk, what she holds, a long answer whole, her names, the page about her, her door, the stand, or a thing
// that is open (receipt: what she did for it). Only her door has two ways to it: from Home, and from the last line of the page about her, which stays under it
export type Over = null | 'earlier' | 'holds' | 'answer' | 'names' | 'about' | 'door' | 'about-door' | 'stand' | { thing: string; receipt?: true };
// her middle on the screen, and how large her stage is there, in px. dot: her smallest living form, so many px across, drawn as she is in her seat
export type HerSpot = { x: number; y: number } & ({ stage: number } | { dot: number }) & { ms?: number };
export type Glass = {
  at: Where; go: (to: Where) => void;                                  // the place he is in; a press on a name of the bar does the same
  over: Over; lay: (o: Over, whole?: string) => void;                  // lay(null) goes one step back: to what lay there before it
  whole: string;                                                       // for 'answer': the words it was opened from, all of them
  open: (id: string, as?: 'receipt') => void;                          // what a handle or an answer of hers leads to: a thing (or its receipt), or a place
  // the pill is a writing line. asks: the words in it while it is empty, where they are not "Write to her"; goes: what he writes goes there, once, and
  // not into the talk
  writing: boolean; write: (on: boolean, asks?: string, goes?: (words: string) => void) => void; asks?: string; goes?: (words: string) => void;
  talk: (by?: string) => void;                                         // she listens, and the bar takes the shape of a talk. by: see Her.touch
  phone: Phone;
  landed: boolean;                                                     // she is on the page: her sentence may come
  pull: SharedValue<number>;                                           // px that a finger pulls her along: on Home, and with her the sheet under her
  earlier: () => void;                                                 // a touch on words of hers that rest on Home: the earlier talk, as by the pull
  need: (px: number) => void;                                          // Home's words are so high: where that is too much for the screen, she gives way. 0: nothing stands there
  fly: Fly;                                                            // the one point that travels (Fly.tsx): fly(from, to, tint), done when it has landed
  put: (spot: HerSpot | null) => void;                                 // the stand has places of its own for her light: it says where she is, and null when she goes back
  covers: (on: boolean) => void;                                       // a page she made lies over the whole screen (kinds/Itself.tsx): her small light goes out, and no finger there is for what lies under it
  caption?: string;                                                    // one quiet line under her name, from the start file
  // the screen, in px. under: where her sentence begins on Home; line: where his line stands; above: from the screen's foot to 24 px over the bar;
  // foot: so much of a page's foot the bar takes while a talk goes on over it
  size: { width: number; height: number; top: number; safe: number; under: number; line: number; above: number; foot: number; words: number; keys: number };
};
// exchange: what stands of a talk on the glass; turned: he has turned to the page, and what stands of a talk that is over goes (home/exchange.ts)
export const HerHere = createContext<{ her: Her; now: Now; exchange: Exchange | null; turned: () => void } | null>(null), GlassHere = createContext<Glass | null>(null);
export const useHer = () => { const h = useContext(HerHere); if (!h) throw new Error('outside of the glass'); return h; };
export const useGlass = () => { const g = useContext(GlassHere); if (!g) throw new Error('outside of the glass'); return g; };
// So much stays free at a page's foot. It grows once, when a talk goes on over the page, and never shrinks while the page stands: his silence ends a talk too, perhaps in the
// second his thumb is on its way to something at that foot, and nothing a finger can be on its way to may move by itself
export function useFoot() { const { size } = useGlass(), [most, setMost] = useState(size.foot); if (size.foot > most) setMost(size.foot); return Math.max(sheet.foot, most, size.foot); }
