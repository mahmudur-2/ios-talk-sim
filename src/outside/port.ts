// src/outside/port.ts: a press from outside the app (the App Shortcuts). Types only.
import type { Called } from '../sound/hark.ts';

export type Outside = {
  take(): boolean;                      // true once, for a press that came before the app was ready
  listen(on: (by?: Called) => void): () => void;   // a press while the app runs; the function given back removes the listener. by: a press that leaves the phone as it is, locked or not, and the app behind
  heeds?(yes: boolean): void;           // such a press may begin a talk: her server knows what one on a locked phone is
};
