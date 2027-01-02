// What Home says, from what is true of her now. Pure, so a test can ask it. The words come from the lists or from her; none is made here.
import type { Says } from '../../contract/things.ts';
import { ABOUT, GIVES, HOME, NOTES } from '../../look/words.ts';
import { handlesOf } from '../handles.ts';
import type { Now } from '../her.ts';
import { hourOf } from '../places/work.ts';

// How home is, in a sentence: the value of her name, and the last line of the page behind it
export const homeIs = (n: Pick<Now, 'door' | 'home'>) => (n.door === 'none' ? ABOUT.lost : n.door === 'unread' ? ABOUT.notRead : n.home === 'open' ? ABOUT.answers : ABOUT.silent);

// Where the words lead that he can touch in a note: to the iPhone's Settings, or to the page where he gives her address and her key
export const leads = (note: string): { phone?: true; door?: true } => (note === NOTES.N9 || note === GIVES.not.camera ? { phone: true } : note === NOTES.N17 || note === NOTES.N18 ? { door: true } : {});

// quiet: written in `sub`; free: her own words, in which a bracket is a bracket; its handle leads to her door, or to the iPhone's Settings; next: what she reminds him of next, with its hour. It stands there only while nothing waits
export type HomeSays = Says & { quiet?: true; free?: true; door?: true; phone?: true; next?: { hour: string; says: string } };
export function homeSays(n: Now, at = Date.now()): HomeSays | null {
  if (n.door === 'reading') return null;
  if (n.door === 'none') return { text: HOME.noDoor, door: true };
  if (n.door === 'unread') return { text: ABOUT.notRead, quiet: true };
  const to = leads(n.note), under = n.note ? { more: n.note, ...to } : {};
  // what she has for him goes before a note, which then stands under it, in the place of her second sentence: most talks end with one, and it would
  // hide her answer, or her question, until his next touch
  if (n.late && !n.away) return { text: n.late, free: true, ...under };
  if (n.news && !n.away) return { text: HOME.news, ...under };
  if (n.holds.says && !n.away) return n.note ? { ...n.holds.says, opens: n.holds.says.opens?.slice(0, handlesOf(n.holds.says.text).length), ...under } : n.holds.says;   // and what her second sentence led to is gone with it
  if (n.note) return { text: n.note, quiet: true, ...to };
  if (n.away) return { text: n.keeps ? `${HOME.away} ${HOME.awayKeeps}` : HOME.away };
  if (n.home === 'closed' || n.ask) return null;                          // ask: something waits on him, and the card over the bar says what
  if (n.can.includes('holds')) {                                          // she named what she holds, and nothing in it waits (or he put it off, and then nothing is said)
    if (n.holds.things.some((x) => x.stands === 'yes' || x.stands === 'ready')) return null;
    const next = n.reminds.find((r) => r.at > at);
    return { text: HOME.nothing, ...(next ? { next: { hour: hourOf(next.at, at), says: next.body } } : {}) };
  }
  const last = n.earlier.lines.filter((l) => l.who === 'her').at(-1);
  return last ? { text: last.text, quiet: true, free: true } : null;
}
