// The door in the Keychain (keychain.ts): T15, on a fake store. Made-up data only.
//   node --test src/shell/keychain.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { keychain } from './keychain.ts';
import type { Store } from './keychain.ts';

const DOOR = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };

test('T15 the door is kept in the Keychain as "after the first unlock, this device only", on save and on read', async () => {
  const items = new Map<string, string>(), asked: number[] = [];
  const store: Store = {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 7,   // a made-up value of the constant
    getItemAsync: async (k, o) => { asked.push(o.keychainAccessible); return items.get(k) ?? null; },
    setItemAsync: async (k, v, o) => { asked.push(o.keychainAccessible); items.set(k, v); },
  };
  const k = keychain(store);
  assert.equal(await k.read(), null, 'nothing kept yet');
  await k.save(DOOR);
  assert.deepEqual(await k.read(), DOOR);
  assert.deepEqual(asked, [7, 7, 7]);
});
