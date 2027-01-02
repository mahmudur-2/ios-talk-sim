// One touch on the bar does one thing. A touch that became a drag does nothing at its end; a hold has done its thing already. That is kept here
// and not left to the press itself: a hold changes what lies under the finger (it opens a talk, and in a talk her seat has no hold). An iPhone asks
// for a hold only when the finger leaves, finds none there any more and takes it for a touch; a browser gives that touch to the sign that lies there now.
// How long he held is told by the finger's own times, for the press counts only from when the app hears of the finger: an app that was busy meanwhile
// hears of it late, and a hold of three seconds would pass for a touch, or for nothing where the phone took the finger away instead of lifting it.
// A finger that went further than the press itself allows a hold (STILL) held nothing, however long it took: he slides off her seat to leave it.
// What brings no time (a browser's click, a reading aid) is a touch.
import { bar } from '../../look/measures.ts';

export type Acts = { does: () => void; holds?: () => void; onPressIn?: () => void; onPressOut?: () => void };
type Finger = { nativeEvent?: { timestamp?: number; pageX?: number; pageY?: number } };
const STILL = 10;                                                          // px, as React Native's own press measures it
const placeOf = (e?: Finger) => ({ t: e?.nativeEvent?.timestamp ?? NaN, x: e?.nativeEvent?.pageX ?? NaN, y: e?.nativeEvent?.pageY ?? NaN }), NOWHERE = placeOf();
export function makeFinger() {
  let dragged = false, held = false, came = NOWHERE;
  const leaves = (e?: Finger, holds?: () => void) => { const from = came, to = placeOf(e); came = NOWHERE;
    if (holds && !dragged && !held && to.t - from.t >= bar.holdMs && Math.hypot(to.x - from.x, to.y - from.y) <= STILL) { held = true; holds(); } };
  return {
    begins: () => { dragged = false; },
    drags: () => { dragged = true; },
    on: ({ does, holds, onPressIn, onPressOut }: Acts) => ({
      onPressIn: (e?: Finger) => { dragged = held = false; came = placeOf(e); onPressIn?.(); },   // also where no drag can begin: one that began just before a talk opened left every sign of that talk dead, End too
      onPressOut: (e?: Finger) => { leaves(e, holds); onPressOut?.(); },
      onPress: (e?: Finger) => { leaves(e, holds); if (!dragged && !held) does(); },
      onLongPress: holds ? () => { if (!dragged) { held = true; holds(); } } : undefined,
    }),
  };
}
