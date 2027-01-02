// src/outside/port.ts: a press from outside the app (the App Shortcut). Types only.
export type Outside = {
  take(): boolean;                      // true once, for a press that came before the app was ready
  listen(on: () => void): () => void;   // a press while the app runs; the function given back removes the listener
};
