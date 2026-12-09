// src/push/port.ts: the door between the push controller and native iOS APNs. Types only.
export type PushNotice = { id: string; title: string; body: string; tapped: boolean };
export type PushEnableResult =
  | { ok: true }
  | { ok: false; why: 'denied' | 'error'; detail: string };
export type PushEvent =
  | { type: 'token'; token: string }
  | { type: 'error'; detail: string }
  | { type: 'notice'; notice: PushNotice };
export type PushPort = {
  enable(): Promise<PushEnableResult>;
  disable(): void;
  currentToken(): string | null;
  takeOpened(): PushNotice | null;
  listen(on: (e: PushEvent) => void): () => void;
};
