// src/push/push.ts: app-side APNs registration machine, OFF by default.
// - Speaks ONLY to her door address (<door.address>/companion/push) with her two CF-Access service-token headers.
// - While OFF: never prompts iOS, never calls registerForRemoteNotifications(), never calls fetch().
// - While ON: asks iOS permission, registers with APNs, posts the hex device token to POST /companion/push, forwards
//   incoming/tapped notices, and never caches the APNs token on disk (Apple: fetch fresh from iOS each launch).
// - Turning OFF after ON: unregisters with iOS and sends DELETE /companion/push for the last registered token.
// - Closing the app (close()): stops listeners without unregistering, so pushes still arrive while the app is closed.
import { addressOk } from '../shell/shell.ts';
import type { Door } from '../shell/shell.ts';
import type { PushNotice, PushPort } from './port.ts';

export type PushStatus = 'off' | 'enabling' | 'waiting-token' | 'registering' | 'on' | 'denied' | 'error';
export type PushView = { status: PushStatus; detail: string };
export const PUSH_OFF: PushView = { status: 'off', detail: '' };
export const TOKEN_OK = /^[0-9a-f]{32,512}$/i;

export type PushFetch = (url: string, init: { method: 'POST' | 'DELETE'; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number }>;
export const pushUrl = (address: string) => `${address.replace(/\/$/, '')}/companion/push`;

export function makePush(o: {
  door: Door;
  port: PushPort;
  enabled?: boolean;
  fetch?: PushFetch;
  show: (v: PushView) => void;
  onNotice?: (n: PushNotice) => void;
}) {
  const sendHttp: PushFetch = o.fetch ?? ((url, init) => fetch(url, init));
  let on = false, shut = false, seq = 0;
  let registeredToken: string | null = null;
  let unlisten: (() => void) | null = null;

  const draw = (status: PushStatus, detail = '') => { if (!shut) o.show({ status, detail }); };
  const headers = () => ({
    'CF-Access-Client-Id': o.door.clientId,
    'CF-Access-Client-Secret': o.door.clientSecret,
    'content-type': 'application/json',
  });

  async function register(token: string, run: number) {
    if (!on || shut || run !== seq) return;
    if (!TOKEN_OK.test(token)) return draw('error', 'The phone returned an unexpected push token format.');
    if (token === registeredToken) return draw('on');
    if (!addressOk(o.door.address)) return draw('error', 'Her address is not valid.');
    draw('registering');
    try {
      const r = await sendHttp(pushUrl(o.door.address), {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ platform: 'ios', token }),
      });
      if (!on || shut || run !== seq) return;
      if (r.ok) { registeredToken = token; return draw('on'); }
      if (r.status === 404 || r.status === 501) return draw('error', 'Her server does not accept push tokens yet.');
      if (r.status === 403) return draw('error', 'Her door refused the push token.');
      return draw('error', `Her server answered ${r.status}.`);
    } catch (e) {
      if (!on || shut || run !== seq) return;
      return draw('error', `Could not reach her server: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function turnOn() {
    if (on || shut) return;
    on = true;
    const run = ++seq;
    draw('enabling');
    unlisten = o.port.listen((e) => {
      if (!on || shut || run !== seq) return;
      if (e.type === 'token') void register(e.token, run);
      else if (e.type === 'error') draw('error', e.detail);
      else if (e.type === 'notice') o.onNotice?.(e.notice);
    });
    const opened = o.port.takeOpened();
    if (opened) o.onNotice?.(opened);
    const res = await o.port.enable();
    if (!on || shut || run !== seq) return;
    if (!res.ok) return draw(res.why === 'denied' ? 'denied' : 'error', res.detail);
    draw('waiting-token');
    const existing = o.port.currentToken();
    if (existing) await register(existing, run);
  }

  async function turnOff() {
    const wasOn = on;
    on = false;
    seq++;
    unlisten?.();
    unlisten = null;
    const token = registeredToken;
    registeredToken = null;
    if (wasOn) o.port.disable();
    draw('off');
    if (token && addressOk(o.door.address)) {
      try {
        await sendHttp(pushUrl(o.door.address), {
          method: 'DELETE',
          headers: headers(),
          body: JSON.stringify({ platform: 'ios', token }),
        });
      } catch { /* best-effort cleanup when turning push off */ }
    }
  }

  if (o.enabled === true) void turnOn();
  else draw('off');

  return {
    setEnabled(next: boolean) {
      return next ? turnOn() : turnOff();
    },
    close() {
      shut = true;
      seq++;
      unlisten?.();
      unlisten = null;
    },
  };
}
export type PushController = ReturnType<typeof makePush>;
