// What she holds for him, as she says it: how everything stands, never what changed, so a lost message leaves nothing wrong. The phone keeps
// no copy. Four laws: every word in here is hers; what she does not send is not drawn; the order of a list is hers; a right she does not write
// out does not exist. The app shows it once she names the ability `holds`; what comes of it today is what her hands made (shell/held.ts reads it).
import type { Given } from '../phone/port.ts';

export const VERSION = 1;

// ---- what every part is made of. [Square brackets] in a sentence make a handle: words he can touch (a bracket that is none: literal, in glass/handles.ts)
export type Five = 1 | 2 | 3 | 4 | 5;
// a word he can answer with. opens: the thing or the place it leads to; without it, it goes to her as an act that does its id. At most two stand together
export type Answer = { id: string; words: string; opens?: string };
// a sentence he can change. The words in the brackets say how it is now; choices: everything the n-th handle can say, the present words among it (two: a
// touch flips it; more: they stand in a row). A handle without choices is an act by itself ([Take it back]). After his touch she sends the sentence anew
export type Line = {
  id: string; says: string; choices?: readonly (readonly string[])[];
  captions?: readonly string[];                          // under it
  under?: string;                                        // the small label it stands under
  from?: string;                                         // the words of his it came from, shown at a touch
  goes?: string;                                         // the small word at its right that takes it away: 'Undo', 'Not anymore'
  quiet?: true;                                          // it says less than the others, and stands in their shade
  off?: readonly (readonly [words: string, why: string])[];   // choices that cannot be taken now, each with why, in a word or two ('': she does not say)
  waits?: boolean;                                       // it changes only once she says so: after his touch (true) it is dimmed and its old words stand, until she sends it anew. Not given: his words stand at once
};

// ---- a thing she holds, or has done
// one entry for each kind: what its body is made of. Its view stands under the same name in glass/kinds. A kind that this build does not know is shown
// plainly: title, her sentence, proof
export type Row = { says: string; n: number; lost?: number };           // lost: how much went missing between the row before and this one
export type Sight = { picture: string; high: number; spot?: readonly [x: number, y: number, wide: number, high: number] };   // high: its height, for a width of 1. spot: the part that matters, in parts of its width and height
export type Shown = { words: readonly string[] } | Sight;
export interface Bodies {
  plain: { text: string };
  answer: { text: string; rows?: readonly Row[]; copies?: true };
  pick: { facts?: string; sees?: string; reason: string; worry?: string; or?: string };     // the title is the pick. sees: what the handle in the facts opens. or: the others; the one he touches (its number) trades places with the title
  change: { text?: string; rows?: readonly Row[]; before: Shown; after: Shown };
  draft: { to: string; text: string; says?: string };                    // the text is his words to be. says: 'Say what to change.'
  words: { his: readonly string[]; heard: readonly { id: string; says: string; yours?: true }[] };   // his own words, clean, and what she heard in them. yours: he handed her that line
  deeper: { text: string; more?: string; drawn?: { boxes: readonly { id: string; words: string; says: string }[]; arrows: readonly (readonly [from: string, to: string])[] } };
  idea: { his: string; reasons: readonly string[]; turns: string };      // the title is her verdict. turns: what would change her mind
  guide: { steps: readonly (Sight & { says: string })[]; at: number; waits?: string };      // waits: she waits for his next picture. When it is done, `at` is past the last step
  letter: { sight: Sight; says: string; facts?: readonly (readonly [what: string, value: string])[]; draft?: Bodies['draft'] };
  talked: { pairs: readonly (readonly [theirs: string, his: string])[] };                   // a talk in two languages
  made: { sight: Sight; before?: Sight; versions?: readonly { id: string; when: string }[]; seen?: string; looks?: readonly (Sight & { id: string; mine?: true })[]; says?: string };   // seen: the version in view. looks: three first looks; mine: her pick
  offer: { read: string; wants: readonly string[]; leaves: string };     // what she read of a link or a program he gave her
}
export type Kind = keyof Bodies;
export type Stands = 'now' | 'waiting' | 'ready' | 'yes' | 'resting' | 'done' | 'failed';

// his yes: one answer whose weight grows with what leaves his house. says: the question by itself ('Put your page online?'); words: what the answer reads
// ('Yes', 'Slide to put it online', 'Open in Messages'). yes: a pill; slide; glance: the slide, then Face ID; sheet: Apple's own sheet, and he sends it himself
export type Ask = { by: 'yes' | 'slide' | 'glance' | 'sheet'; words: string; says?: string };
export type Back = 'touch' | 'slide';                    // how what is done is taken back; it is only there where it truly can be
export type Receipt = { did: readonly string[]; touched: readonly string[]; lies: string; proof: readonly string[]; who: string; steps: readonly (readonly [when: string, what: string])[]; back?: Back; keep?: true };   // keep: that way can become an ability

type Base = {
  id: string;
  lives: 'think' | 'see' | 'make' | 'teach' | null;      // the place where it stays
  stands: Stands;
  string?: Five; tint: Five;                             // where its point stands in her light, and which string sounds (none: it has no point); the tint of its project
  project?: string;
  line: string;                                          // her sentence for it in a list, as it is now
  came: { how: 'said' | 'wrote' | 'shared' | 'showed'; when: string; words: string; picture?: string; entry?: string };   // entry: the id of his line in the talk
  title: string;
  at?: number;                                           // when she began it, ms since 1970: only of what he asked to see in a talk: it opens by itself (places/work.ts drawnOf)
  picture?: string;                                      // the thing itself, small
  open?: { file: string; what: 'page' | 'file' };        // ... and whole: a page that fills the screen (glass/kinds/Itself.tsx), or another file
  called?: string;                                       // its name on a shelf, where the title alone (it may be her answer) would say too little
  shelf?: string;                                        // on the shelf of its place: what it is, and when
  older?: true;                                          // there it lies folded away, under the older ones
  proof?: { says: string; more: readonly string[] };
  steps?: readonly string[];                             // what truly happened last, the newest first
  asks?: Ask; answers?: readonly Answer[];               // an answer with the id `later` folds the thing and changes nothing
  result?: { says: string; undo?: Back };                // what became of it; the caption under a done or a failed thing. While it still asks: why his yes did nothing
  touch?: 'sent' | 'not' | 'away';                       // no word of hers, the phone's own: his touch on it is on its way; it did nothing, and `result` says why; it did not reach home
  wonders?: string;                                      // her one question once it is done (may she do this kind alone?); its answers are `answers`
  receipt?: Receipt;
  night?: string;                                        // under which of his nights it stands among what is done. Done, with neither a night nor a result: it only lies in its place, and nothing she did
};
export type ThingOf<K extends Kind> = Base & { kind: K; body: Bodies[K] };
export type Thing = { [K in Kind]: ThingOf<K> }[Kind];

// ---- what the places and the pages behind her name show
export type Reminder = { id: string; at: number; says: string; ahead: string; due?: true };  // at: the hour, in ms. ahead: its line while the hour is still to come
export type Project = { name: string; tint: Five; says: string };        // Make: where it stands
export type Guess = { id: string; whose: 'hers' | 'his'; says: string; why?: string; caption: string; stands: 'open' | 'held' | 'wrong' };
// what she can do. A rule can only be moved to where `to` allows it: without it, it stands fast
export type At = 'may' | 'asks' | 'never';
export type Rule = { id: string; says: string; at: At; to?: readonly At[] };
export type Ability = { id: string; says: string; fresh?: true; rules: readonly Rule[]; runs?: Line; from?: string };
export type Reach = { id: string; says: string; reaches: readonly string[]; line?: Line };
export type Limit = { id: string; says: string; how?: string; answer?: Answer; shows?: { picture: string; caption: string } };   // how: what opens it
export type Teach = { can: readonly Ability[]; reach: readonly Reach[]; ends: readonly Limit[]; short?: readonly Limit[] };      // short: the list he can pick from
// a name she can take. name: what stands after the × (she as she is has none). caption: one true line under it, only when there is one
export type Mind = { id: string; name?: string; works?: true; stands: 'in' | 'rests' | 'wakes' | 'sleeps'; as?: Line; caption?: string };
export type Chapter = { id: string; says: string; caption: string; lines: readonly Line[] };                                     // the page about her

// what Home says: her sentence, her second one, and her answers. opens: what the handles of both open, counted through: a thing or a place
export type Says = { text: string; more?: string; opens?: readonly string[]; answers?: readonly Answer[]; looks?: true };   // looks: under it stands the row of her eight looks (the first evening)
export type Held = {
  says: Says | null;
  things: readonly Thing[];
  rests?: string;                                        // 'Two more are resting. I'll bring each when it's time.'
  reminders?: readonly Reminder[]; projects?: readonly Project[]; guesses?: readonly Guess[]; teach?: Teach; minds?: readonly Mind[]; about?: readonly Chapter[];
};
export const NOTHING: Held = { says: null, things: [] };

// An act of his. Each gets a number on the phone, so it arrives once. on: the id of what he touched ('home': her sentence there). does: the id of an
// answer of hers, or one of these words
//   a thing        seen (it lies open before him) · yes (to what it asks) · undo · choose (with: the number of the other pick, a version, a look) · yours, leave (on: a line she heard) ·
//                  circle (with: where, and what bothers him) · keep, back (its receipt) · gone (let go)
//   a line         choose (with: the words) · touch (a handle without choices) · gone
//   an ability     seen · move (on: the rule; with: may, asks, never) · try · gone
//   a connection   gone
//   a guess        held · wrong
//   a mind         be
//   a reminder     done · hour
export type Act = { on: string; does: string; with?: string };
// her side of all this, as the screens get it: the real one speaks over the line, the pretend one plays the day
export type Side = {
  now: () => Held; watch: (f: (h: Held) => void) => () => void; act: (a: Act & { n: number }) => void;
  file?: (name: string) => string | Promise<string | null>;       // what a picture's name, or a page's, stands for: see Her.file (glass/her.ts)
  show?: (given: Given, to?: string) => Promise<string | null>;   // see Her.show (glass/her.ts)
};
