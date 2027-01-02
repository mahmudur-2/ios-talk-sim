// src/push/phone.ts: the port of native APNs push (port.ts) made real over modules/push.
// - Never prompts, registers, or attaches native listeners until listen() / enable() is called (Push ON).
// - Accepts a null/missing native module cleanly so JS startup never crashes if PhonePush is unlinked.
// - Normalizes native errors and drops empty tokens; delivers a cold-launch opened notice once (takeOpened()).
// The app gives modules/push/index.ts; tests give a fake native side.
import type { PushEnableResult, PushEvent, PushNotice, PushPort } from './port.ts';

export type NativeEvents = {
  token: (e: { token: string }) => void;
  error: (e: { detail: string }) => void;
  notice: (e: PushNotice) => void;
};
export type Native = {
  enable(): Promise<PushEnableResult>;
  disable(): void;
  currentToken(): string | null;
  takeOpened(): PushNotice | null;
  addListener<K extends keyof NativeEvents>(name: K, listener: NativeEvents[K]): { remove(): void };
};

// whether iOS lets this build ring at all: not without the native part, and not without the right in the profile it is signed with
export type NativeRight = { mayRing(): boolean };
export const mayRing = (native: Partial<NativeRight> | null | undefined): boolean => { try { return native?.mayRing?.() === true; } catch { return false; } };

export function makePhonePush(native: Native | null | undefined): PushPort {
  if (!native) {
    return {
      enable: async () => ({ ok: false, why: 'error', detail: 'Push notifications are not available in this build.' }),
      disable() {},
      currentToken: () => null,
      takeOpened: () => null,
      listen: () => () => {},
    };
  }

  let on: ((e: PushEvent) => void) | null = null;
  let subs: { remove(): void }[] = [];
  const detach = () => {
    for (const s of subs) s.remove();
    subs = [];
  };
  const tell = (e: PushEvent) => on?.(e);

  return {
    async enable() {
      try { return await native.enable(); }
      catch (e) { return { ok: false, why: 'error', detail: e instanceof Error ? e.message : String(e) }; }
    },
    disable() { native.disable(); },
    currentToken() {
      const t = native.currentToken();
      return typeof t === 'string' && t.trim() ? t.trim() : null;
    },
    takeOpened() {
      const n = native.takeOpened();
      return n ? { id: String(n.id ?? ''), title: String(n.title ?? ''), body: String(n.body ?? ''), tapped: Boolean(n.tapped) } : null;
    },
    listen(fn) {
      detach();
      on = fn;
      subs = [
        native.addListener('token', ({ token }) => {
          const clean = typeof token === 'string' ? token.trim() : '';
          if (clean) tell({ type: 'token', token: clean });
        }),
        native.addListener('error', ({ detail }) => {
          tell({ type: 'error', detail: typeof detail === 'string' && detail ? detail : 'APNs registration failed.' });
        }),
        native.addListener('notice', (n) => {
          if (!on) return;
          if (n.tapped) native.takeOpened(); // clear the stored cold-launch mark so takeOpened() does not fire it twice
          tell({ type: 'notice', notice: { id: String(n.id ?? ''), title: String(n.title ?? ''), body: String(n.body ?? ''), tapped: Boolean(n.tapped) } });
        }),
      ];
      return () => {
        if (on === fn) {
          on = null;
          detach();
        }
      };
    },
  };
}
