// What only the phone around the glass can do. The start file brings it: the app's from the iPhone, the mockup's from the browser. The glass
// asks for nothing else of the phone; her line and the sound go through the talk (glass/her.ts).
import type { ReactNode } from 'react';
import type { Look } from '../look/store.ts';
import type { Renews } from '../renew/renew.ts';
import type { Days } from './hand.ts';

// the three ticks of the design and no others: a press on the bar; his touch begins a talk (given before the microphone opens, which keeps an iPhone's
// ticks silent), the drop joins her seat, or the slide's knob goes home; his yes is taken
export type Tick = 'tap' | 'soft' | 'yes';
// something he hands her with his words: a picture or a file. id: its own for good, so a second try is the same thing to her; looks: its small picture, by name (glass/Picture.tsx); a file without
// one shows its name; high: how high the picture is, for a width of 1 (See shows all of it); private: it stays on his own PC, and no model in the cloud sees it; load: what goes up to her (the
// mockup's things have none)
export type Load = { kind: 'picture' | 'file'; body: string; mime: string; name: string };
export type Given = { id: string; name: string; looks?: string; high?: number; private?: true; load?: Load };
// he chose something and his phone could not give it: too big for her door, not to be opened, or the camera is off for the app. Her note says which (look/words.ts GIVES.not)
export type NotGiven = { not: 'big' | 'unread' | 'camera' };
export type Phone = {
  look: { now: () => Look; keep: (l: Look) => void };                  // the look he chose, read before the first picture
  keyboard: (f: (covers: number) => void) => () => void;               // how many px of the screen's foot the keyboard covers, 0 when it is gone
  tick: (t: Tick) => void;
  settings: () => void;                                                // this app's page in the iPhone's Settings
  copy: (text: string) => void;
  pick?: (from: 'photo' | 'camera' | 'file') => Promise<Given | NotGiven | null>;  // Apple's own picker; null: he took nothing. The plus stands where she names `toss` and this is here
  // his newest screenshot, once he has let the app see his photos. null: he was never asked; 'no': he said no, and Apple's "Limit Access" counts as no
  shots?: { now: () => null | 'no' | { id: string; looks: string; when: string }; ask: () => Promise<void>; watch: (f: () => void) => () => void };
  picture?: (name: string, width: number, height: number) => ReactNode;   // a picture of hers, as large as the glass asks for (glass/Picture.tsx)
  hears?: true;                                                        // it hears her name without a touch (no build can do it yet)
  glance?: () => Promise<boolean>;                                      // Face ID, after a slide for money, for deleting and for a person: true when it was he. Without it such a yes cannot be given here
  hand?: (text: string, to?: string) => Promise<boolean>;              // Apple's own sheet with her words in it: true when he sent them
  days?: Days;                                                         // his calendar, when he asks for it (phone/hand.ts)
  page?: (address: string) => void;                                    // a page of the web, in Apple's own sheet
  // a page that she made, as large as its place: it runs, loads nothing and leads nowhere. foot: so much of it lies under what stands at the screen's foot, and can be scrolled out from there; there: it is drawn
  leaf?: (html: string, foot: number, there: () => void) => ReactNode;
  renews?: Renews;                                                     // it renews its own screens: what he reads of it at the foot of her door, and the word that turns it off
  build: string;
};
