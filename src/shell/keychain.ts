// The door in the phone's Keychain (T15, A5): one item, the address and the token as JSON, kept as "after the first unlock, this
// device only" on save and on read. The app gives expo-secure-store; the test gives a fake one.
import type { PushStore, PushStoreState } from '../push/push.ts';
import type { Door } from './shell.ts';

const KEY = 'door';
const PUSH_KEY = 'push-state';
type Kept = { keychainAccessible: number };
export type Store = {
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: number;
  getItemAsync(key: string, options: Kept): Promise<string | null>;
  setItemAsync(key: string, value: string, options: Kept): Promise<void>;
};

export function keychain(store: Store) {
  const kept: Kept = { keychainAccessible: store.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
  return {
    read: async (): Promise<Door | null> => { const j = await store.getItemAsync(KEY, kept); return j ? JSON.parse(j) : null; },
    save: (d: Door) => store.setItemAsync(KEY, JSON.stringify(d), kept),
  };
}

// Persisted push registration + pending DELETEs in the same device-only Keychain, so turning push off
// always unregisters even across an address change, offline period, or app restart.
export function pushKeychain(store: Store): PushStore {
  const kept: Kept = { keychainAccessible: store.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
  return {
    async read(): Promise<PushStoreState | null> {
      try {
        const raw = await store.getItemAsync(PUSH_KEY, kept);
        return raw ? (JSON.parse(raw) as PushStoreState) : null;
      } catch {
        return null;
      }
    },
    async write(state: PushStoreState): Promise<void> {
      try {
        await store.setItemAsync(PUSH_KEY, JSON.stringify(state), kept);
      } catch { /* ignore Keychain write failure */ }
    },
  };
}
