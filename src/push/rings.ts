// She rings his locked phone. Her server names `push` when it can send a notice, and then, once in the life of the app, the machine that gives it this phone's address goes on (push.ts). The iPhone
// asks him by itself the first time; it keeps his answer and never asks twice, so a no of his is the end of it here too. Where her server does not name it, or this build may not ring, none of this
// runs, and above all nothing asks him. The glass shows nothing of it; a touch on a notice opens the app, which is the iPhone's own doing.
import type { Her } from '../glass/her.ts';
import type { Door } from '../shell/shell.ts';
import type { PushPort } from './port.ts';
import { makePush } from './push.ts';
import type { PushController, PushFetch, PushStatus, PushStore } from './push.ts';

// her.now().can holds `push` only where the build may ring (App.tsx)
export function rings(her: Pick<Her, 'now' | 'watch' | 'theDoor'>, o: { port: PushPort; store: PushStore; fetch?: PushFetch }): () => void {
  let machine: PushController | null = null, door: Door | null = null, was = false, stands: PushStatus = 'off';
  const looks = () => {
    const now = her.now(), is = her.theDoor(), there = now.home === 'open' && now.can.includes('push'), back = there && !was;
    was = there;
    if (!is || !there) return;
    // he gave her another door: the old home forgets this phone, the new one learns of it. Or her server was not reached the last time, and her line is back: once more
    if (machine) { if (is !== door || (back && stands === 'error')) void machine.update(is, true); }
    else if (now.open) return;                                             // not into a talk: the iPhone's question would lie over it. After the talk, then
    else machine = makePush({ door: is, port: o.port, store: o.store, fetch: o.fetch, enabled: true, show: (v) => { stands = v.status; } });
    door = is;
  };
  const un = her.watch(looks);
  looks();
  return () => { un(); machine?.close(); };
}
