// Her card on his lock screen and her light in the black pill at the top, while they talk: when iOS gets a new picture of her, and which (modules/card, drawn by plugins/card). Light goes into her while
// she listens, one ring for each piece of his that she hears; light goes out of her while she speaks, in a new pose with each piece of hers. Never more than one picture in two seconds: iOS moves from
// one to the next in that time, and an app that sends more is throttled. While the app is in front nobody sees the card: it gets a new picture only when he has left the app or locked the phone.
import type { HerVoice } from '../glass/loud.ts';
import { card } from '../look/measures.ts';
import type { ThemeId } from '../look/themes.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

export type CardPicture = { look: ThemeId; speaks: boolean; loud: number; size: number; turn: number; rings: number; shut: boolean };
// stands: ms after which a picture is no longer true: iOS then draws her gathered by itself
export type NativeCard = { may(): boolean; begin(p: CardPicture, stands: number): Promise<boolean>; turn(p: CardPicture, stands: number): void; end(): void };
export type TalkCard = { is: (n: { open: boolean; speaks: boolean; shut: boolean; front: boolean }) => void; his: (level: number) => void; hers: (v: HerVoice) => void };
const STANDS = 8 * 60 * 60_000, HEARD = 0.2;                                  // a talk at rest stays as it is for as long as iOS keeps a card at all; quieter than HEARD is no word of his

export function makeCard(native: NativeCard, look: () => ThemeId, clock: Clock = realClock, now: () => number = Date.now): TalkCard {
  const pic: CardPicture = { look: 'nightblue', speaks: false, loud: 0, size: 1, turn: 0, rings: 0, shut: false };
  let open = false, front = true, asked = false, there = false, last = 0, n = 0, heard = 0, lit = 0, waits: (() => void) | null = null, shown = '';
  const stands = () => (pic.speaks ? Math.max(card.every, lit - now()) + card.fallsMs : STANDS);
  function put() {
    if (!there || front || waits || JSON.stringify(pic) === shown) return;
    const left = last + card.every - now();
    if (left > 0) { waits = clock(left, () => { waits = null; put(); }); return; }
    last = now(); shown = JSON.stringify(pic); native.turn({ ...pic }, stands());
  }
  return {
    is(next) {
      const begins = next.open && !open, ends = open && !next.open;
      if (begins || (open && front && !next.front)) pic.look = look();        // he may have changed her look in the app meanwhile
      open = next.open; front = next.front; pic.speaks = next.speaks; pic.shut = next.shut;
      if (ends) { there = false; waits?.(); waits = null; Object.assign(pic, { rings: 0, loud: 0, size: 1, turn: 0 }); shown = ''; if (asked) native.end(); asked = false; return; }
      if (begins) { asked = native.may(); if (!asked) return; last = now(); shown = JSON.stringify(pic); void native.begin({ ...pic }, stands()).then((yes) => { if (!open) { if (yes) native.end(); return; } there = yes; put(); }, () => {}); return; }
      put();
    },
    his(level) { if (!open || pic.speaks || pic.shut || level <= HEARD || now() - heard < card.every) return; heard = now(); pic.rings++; put(); },
    hers(v) {
      if (!open || !v?.loud.length) return;
      const loud = Math.min(1, v.loud.reduce((a, b) => a + b, 0) / v.loud.length / 0.75), to = 1 + 0.12 * loud;
      lit = now() + v.loud.length * 20;                                       // so long this piece of hers lasts
      // two phrases that are equally loud still do not look alike
      pic.size = +(Math.abs(to - pic.size) < 0.035 ? (pic.size > 1.06 ? pic.size - 0.06 : pic.size + 0.05) : to).toFixed(3); pic.turn = Math.round(pic.turn + (n++ % 2 ? -34 : 46) * loud); pic.loud = +(0.7 + 0.3 * loud).toFixed(2);
      if (pic.speaks) put();
    },
  };
}
