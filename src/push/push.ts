// src/push/push.ts: app-side APNs registration machine, OFF by default (rings.ts switches it on, once her server names `push`).
// - Speaks ONLY to her door address (<door.address>/companion/push) with her two CF-Access service-token headers.
// - While OFF: never prompts iOS, never calls registerForRemoteNotifications(), never calls POST.
// - While ON: asks iOS permission, registers with APNs, posts the hex device token to POST /companion/push, and
//   forwards incoming/tapped notices.
// - Turning OFF (including across address/credential changes, offline periods, or after a restart before POST runs):
//   always calls port.disable() when active and queues DELETE /companion/push in the device-only PushStore until
//   the server confirms removal.
// - Only her own word is a yes, for both: a JSON with `ok: true`. Behind her gate a wrong key gets a login page with status 200.
// - Closing the app (close()): stops listeners/timers without unregistering, so pushes still arrive while closed.
import { addressOk } from '../shell/shell.ts';
import type { Door } from '../shell/shell.ts';
import { FIRST_WAIT_MS, MAX_WAIT_MS, realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';
import type { PushNotice, PushPort } from './port.ts';

export type PushStatus = 'off' | 'enabling' | 'waiting-token' | 'registering' | 'on' | 'denied' | 'error';
export type PushView = { status: PushStatus; detail: string };
export const PUSH_OFF: PushView = { status: 'off', detail: '' };
export const TOKEN_OK = /^[0-9a-f]{32,512}$/i;

export type PushRegistration = {
  address: string;
  clientId: string;
  clientSecret: string;
  token: string;
};
export type PushStoreState = {
  active: PushRegistration | null;
  pendingDeletes: PushRegistration[];
};
export type PushStore = {
  read(): Promise<PushStoreState | null>;
  write(state: PushStoreState): Promise<void>;
};

export type PushFetch = (url: string, init: { method: 'POST' | 'DELETE'; headers: Record<string, string>; body: string }) => Promise<PushReply>;
type PushReply = { ok: boolean; status: number; json(): Promise<unknown> };
const saysYes = async (r: PushReply) => r.ok && ((await r.json().catch(() => null)) as { ok?: unknown } | null)?.ok === true;
export const pushUrl = (address: string) => `${address.replace(/\/$/, '')}/companion/push`;

function validReg(v: unknown): v is PushRegistration {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.address === 'string' &&
    typeof r.clientId === 'string' &&
    typeof r.clientSecret === 'string' &&
    typeof r.token === 'string' &&
    TOKEN_OK.test(r.token)
  );
}

const regKey = (r: Pick<PushRegistration, 'address' | 'token'>) => `${r.address.replace(/\/$/, '')}|${r.token.toLowerCase()}`;

export function makePush(o: {
  door: Door;
  port: PushPort;
  enabled?: boolean;
  store?: PushStore;
  fetch?: PushFetch;
  clock?: Clock;
  show: (v: PushView) => void;
  onNotice?: (n: PushNotice) => void;
}) {
  const sendHttp: PushFetch = o.fetch ?? ((url, init) => fetch(url, init));
  const clock = o.clock ?? realClock;
  let door: Door = o.door;
  let on = false, shut = false, seq = 0;
  let active: PushRegistration | null = null;
  let confirmed: PushRegistration | null = null;
  let pendingDeletes: PushRegistration[] = [];
  let flushing = false, deleteFails = 0;
  let cancelDeleteRetry: (() => void) | undefined;
  let unlisten: (() => void) | null = null;

  const draw = (status: PushStatus, detail = '') => { if (!shut) o.show({ status, detail }); };
  const headersFor = (d: Pick<Door, 'clientId' | 'clientSecret'>) => ({
    'CF-Access-Client-Id': d.clientId,
    'CF-Access-Client-Secret': d.clientSecret,
    'content-type': 'application/json',
  });

  async function saveStore() {
    if (!o.store) return;
    try {
      await o.store.write({ active, pendingDeletes });
    } catch { /* best-effort persistence */ }
  }

  function enqueueDelete(reg: PushRegistration) {
    const key = regKey(reg);
    if (!pendingDeletes.some((x) => regKey(x) === key)) {
      pendingDeletes = [...pendingDeletes, { ...reg }];
    }
  }

  async function flushDeletes(): Promise<void> {
    if (shut || flushing || pendingDeletes.length === 0) return;
    flushing = true;
    cancelDeleteRetry?.();
    cancelDeleteRetry = undefined;
    let needsRetry = false;
    try {
      for (const reg of [...pendingDeletes]) {
        if (shut) return;
        const key = regKey(reg);
        if (!addressOk(reg.address)) {
          pendingDeletes = pendingDeletes.filter((x) => regKey(x) !== key);
          await saveStore();
          continue;
        }
        try {
          let r = await sendHttp(pushUrl(reg.address), {
            method: 'DELETE',
            headers: headersFor(reg),
            body: JSON.stringify({ platform: 'ios', token: reg.token }),
          });
          let yes = await saysYes(r);
          if (shut) return;
          if (
            (r.status === 403 || (r.ok && !yes)) &&
            door.address.replace(/\/$/, '') === reg.address.replace(/\/$/, '') &&
            (door.clientId !== reg.clientId || door.clientSecret !== reg.clientSecret)
          ) {
            r = await sendHttp(pushUrl(reg.address), {
              method: 'DELETE',
              headers: headersFor(door),
              body: JSON.stringify({ platform: 'ios', token: reg.token }),
            });
            yes = await saysYes(r);
            if (shut) return;
          }
          if (yes || r.status === 404 || r.status === 400 || r.status === 403) {
            pendingDeletes = pendingDeletes.filter((x) => regKey(x) !== key);
            await saveStore();
          } else {
            needsRetry = true;
          }
        } catch {
          needsRetry = true;
        }
      }
    } finally {
      flushing = false;
    }
    if (shut) return;
    if (pendingDeletes.length === 0) {
      deleteFails = 0;
    } else if (needsRetry && !cancelDeleteRetry) {
      const waitMs = Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** deleteFails++);
      cancelDeleteRetry = clock(waitMs, () => {
        cancelDeleteRetry = undefined;
        void flushDeletes();
      });
    }
  }

  const ready: Promise<void> | null = o.store
    ? (async () => {
        try {
          const saved = await o.store!.read();
          if (shut || !saved) return;
          if (Array.isArray(saved.pendingDeletes)) {
            for (const item of saved.pendingDeletes) {
              if (validReg(item)) enqueueDelete(item);
            }
          }
          if (validReg(saved.active) && !active) {
            active = saved.active;
          }
          if (!on && active) {
            const stale = active;
            active = null;
            o.port.disable();
            enqueueDelete(stale);
            await saveStore();
          }
          if (pendingDeletes.length > 0) {
            void flushDeletes();
          }
        } catch { /* ignore unreadable store */ }
      })()
    : null;

  async function register(token: string, run: number) {
    if (!on || shut || run !== seq) return;
    if (!TOKEN_OK.test(token)) return draw('error', 'The phone returned an unexpected push token format.');
    if (
      confirmed &&
      confirmed.token === token &&
      confirmed.address === door.address &&
      confirmed.clientId === door.clientId &&
      confirmed.clientSecret === door.clientSecret
    ) {
      return draw('on');
    }
    if (!addressOk(door.address)) return draw('error', 'Her address is not valid.');
    draw('registering');
    const candidate: PushRegistration = {
      address: door.address,
      clientId: door.clientId,
      clientSecret: door.clientSecret,
      token,
    };
    // Persist optimistically before POST completes so turning OFF mid-flight or after a dropped reply still sends DELETE.
    active = candidate;
    pendingDeletes = pendingDeletes.filter((x) => regKey(x) !== regKey(candidate));
    await saveStore();
    if (!on || shut || run !== seq) return;
    try {
      const r = await sendHttp(pushUrl(door.address), {
        method: 'POST',
        headers: headersFor(door),
        body: JSON.stringify({ platform: 'ios', token }),
      });
      const yes = await saysYes(r);
      if (!on || shut || run !== seq) return;
      if (yes) {
        confirmed = candidate;
        active = candidate;
        await saveStore();
        return draw('on');
      }
      if (r.ok || r.status === 400 || r.status === 403 || r.status === 404 || r.status === 501) {
        if (active === candidate) {
          active = null;
          await saveStore();
        }
      }
      if (r.status === 404 || r.status === 501) return draw('error', 'Her server does not accept push tokens yet.');
      if (r.ok || r.status === 403) return draw('error', 'Her door refused the push token.');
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
    if (ready) await ready;
    if (!on || shut || run !== seq) return;
    const existing = o.port.currentToken();
    if (existing) await register(existing, run);
  }

  async function turnOff() {
    const wasOn = on;
    on = false;
    seq++;
    unlisten?.();
    unlisten = null;
    if (ready) await ready;
    if (shut) return;
    const prevActive = active;
    const nativeToken = wasOn ? o.port.currentToken() : null;
    active = null;
    confirmed = null;
    if (wasOn || prevActive !== null) o.port.disable();
    draw('off');
    if (prevActive) {
      enqueueDelete(prevActive);
    } else if (nativeToken && TOKEN_OK.test(nativeToken)) {
      enqueueDelete({
        address: door.address,
        clientId: door.clientId,
        clientSecret: door.clientSecret,
        token: nativeToken,
      });
    }
    await saveStore();
    await flushDeletes();
  }

  async function update(nextDoor: Door, nextEnabled: boolean) {
    if (shut) return;
    if (ready) await ready;
    if (shut) return;
    if (!nextEnabled) {
      await turnOff();
      door = nextDoor;
      return;
    }
    const addressChanged = active !== null && active.address.replace(/\/$/, '') !== nextDoor.address.replace(/\/$/, '');
    const credsChanged =
      door.address !== nextDoor.address ||
      door.clientId !== nextDoor.clientId ||
      door.clientSecret !== nextDoor.clientSecret;
    if (addressChanged && active) {
      enqueueDelete(active);
      active = null;
      confirmed = null;
      await saveStore();
      void flushDeletes();
    } else if (credsChanged) {
      confirmed = null;
    }
    door = nextDoor;
    if (!on) {
      await turnOn();
    } else if (credsChanged || !confirmed) {                               // the same door again: her server did not take the token the last time
      const existing = o.port.currentToken();
      if (existing) await register(existing, seq);
    }
  }

  if (o.enabled === true) void turnOn();
  else draw('off');

  return {
    setEnabled(next: boolean) {
      return next ? turnOn() : turnOff();
    },
    update,
    flushPendingDeletes: () => flushDeletes(),
    close() {
      shut = true;
      seq++;
      cancelDeleteRetry?.();
      cancelDeleteRetry = undefined;
      unlisten?.();
      unlisten = null;
    },
  };
}
export type PushController = ReturnType<typeof makePush>;
