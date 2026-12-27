// One touch on the bar does one thing. A touch that became a drag does nothing at its end; a hold has done its thing already. That is kept here
// and not left to the press itself: a hold changes what lies under the finger (it opens a talk, and in a talk her seat has no hold). An iPhone asks
// for a hold only when the finger leaves, finds none there any more and takes it for a touch; a browser gives that touch to the sign that lies there now.
export type Acts = { does: () => void; holds?: () => void; onPressIn?: () => void };
export function makeFinger() {
  let dragged = false, held = false;
  return {
    begins: () => { dragged = false; },
    drags: () => { dragged = true; },
    on: ({ does, holds, onPressIn }: Acts) => ({
      onPressIn: () => { held = false; onPressIn?.(); },
      onPress: () => { if (!dragged && !held) does(); },
      onLongPress: holds ? () => { if (!dragged) { held = true; holds(); } } : undefined,
    }),
  };
}
