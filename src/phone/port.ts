// What only the phone around the glass can do. The start file brings it: the app's from the iPhone, the mockup's from the browser. The glass
// asks for nothing else of the phone; her line and the sound go through the talk (glass/her.ts).
import type { ReactNode } from 'react';
import type { Look } from '../look/store.ts';

// the three ticks of the design and no others: a press on the bar; his touch begins a talk (given before the microphone opens, which keeps an iPhone's
// ticks silent), the drop joins her seat, or the slide's knob goes home; his yes is taken
export type Tick = 'tap' | 'soft' | 'yes';
// something he hands her with his words: a picture or a file. looks: its small picture, by name (glass/Picture.tsx); a file without one shows its name
export type Given = { id: string; name: string; looks?: string };
export type Phone = {
  look: { now: () => Look; keep: (l: Look) => void };                  // the look he chose, read before the first picture
  keyboard: (f: (covers: number) => void) => () => void;               // how many px of the screen's foot the keyboard covers, 0 when it is gone
  tick: (t: Tick) => void;
  settings: () => void;                                                // this app's page in the iPhone's Settings
  copy: (text: string) => void;
  pick?: (from: 'photo' | 'camera' | 'file') => Promise<Given | null>;  // Apple's own picker; null: he took nothing. The plus stands where she names `see` and this is here
  // his newest screenshot, once he has let the app see his photos. null: he was never asked; 'no': he said no, and Apple's "Limit Access" counts as no
  shots?: { now: () => null | 'no' | { id: string; looks: string; when: string }; ask: () => Promise<void>; watch: (f: () => void) => () => void };
  picture?: (name: string, width: number, height: number) => ReactNode;   // a picture of hers, as large as the glass asks for (glass/Picture.tsx)
  hears?: true;                                                        // it hears her name without a touch (no build can do it yet)
  glance?: () => Promise<boolean>;                                      // Face ID, after a slide for money, for deleting and for a person: true when it was he. Without it such a yes cannot be given here
  hand?: (text: string, to?: string) => Promise<boolean>;              // Apple's own sheet with her words in it: true when he sent them
  page?: (address: string) => void;                                    // a page of the web, in Apple's own sheet
  build: string;
};
