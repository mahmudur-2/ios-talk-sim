// Where the app on the iPhone begins: the same screens that run in a browser (index.web.js), and behind them the real her: her line, the
// phone's own sound, and what the phone keeps. This file only joins them and decides nothing.
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Dimensions, Image, Keyboard, Linking } from 'react-native';
import PhoneCard from './modules/card/index.ts';
import PhoneHand from './modules/hand/index.ts';
import { PhoneLook } from './modules/look/index.ts';
import PhoneMedia from './modules/media/index.ts';
import PhoneOutside from './modules/outside/index.ts';
import { PhonePageView } from './modules/page/index.ts';
import PhonePush from './modules/push/index.ts';
import PhoneRenew from './modules/renew/index.ts';
import PhoneSound from './modules/sound/index.ts';
import { Glass } from './src/glass/Glass.tsx';
import { herName, makeHer } from './src/glass/her.ts';
import { useLook } from './src/glass/look.tsx';
import { OPENS } from './src/look/places.ts';
import { NAMED } from './src/look/words.ts';
import { makeThemeStore } from './src/look/store.ts';
import { makePhoneOutside } from './src/outside/phone.ts';
import { makeHand } from './src/phone/hand.ts';
import { makeKept } from './src/phone/kept.ts';
import { makePick, takes } from './src/phone/pick.ts';
import type { Phone } from './src/phone/port.ts';
import { makePhonePush, mayRing } from './src/push/phone.ts';
import { rings } from './src/push/rings.ts';
import { makeRenew } from './src/renew/renew.ts';
import { keychain, pushKeychain } from './src/shell/keychain.ts';
import { oldSound } from './src/shell/talk.ts';
import { makeHark } from './src/sound/hark.ts';
import { makePhoneSound } from './src/sound/phone.ts';
import { shareSound } from './src/sound/share.ts';
import type { Connect, LineSocket } from './src/talk/talk-line.ts';

const text = (f: File) => ({
  readSync: () => (f.exists ? f.textSync() : null),
  writeSync: (s: string) => { if (!f.exists) f.create({ overwrite: true }); f.writeSync(s); },
});
const looks = makeThemeStore(PhoneLook, text(new File(Paths.document, 'theme.txt')));
// in the phone's cache folder, so that his words are in no backup; an iPhone may empty it when it has no room, and that costs these facts and nothing else
const kept = makeKept(text(new File(Paths.cache, 'her.json')));
// sound files that an older build may have left. One that cannot be deleted now is tried again at the next start
try { for (const f of Paths.cache.list()) if (f instanceof File && oldSound(f.name)) f.delete(); } catch { /* the next start */ }

// React Native's WebSocket takes the headers as its third argument
const RNSocket = WebSocket as unknown as new (url: string, protocols: string[], options: { headers: Record<string, string> }) => LineSocket;
const connect: Connect = (url, protocols, headers) => new RNSocket(url, protocols, { headers });
const NAME = herName(PhoneLook?.getName());                // the name under the app's icon: this repository is public and does not hold it
const hark = makeHark(PhoneSound, kept.named, NAMED.lost(NAME));   // the phone hears her name by itself, where the build has that ear and he lets it
const her = makeHer({
  name: NAME,
  keeps: { door: keychain(SecureStore), ...kept }, connect, sound: shareSound(makePhoneSound(PhoneSound)).port('talk'), outside: makePhoneOutside(PhoneOutside),
  ...(PhonePush?.later ? { ringer: PhonePush } : {}), ...(PhoneCard ? { card: { native: PhoneCard, look: () => looks.read().id } } : {}),
  ...(hark ? { hark } : {}),
  mute: true, opens: OPENS.filter((a) => (a !== 'named' || !!hark) && (a !== 'push' || mayRing(PhonePush)) && (a !== 'reminders' || !!PhonePush?.later) && (a !== 'toss' || !!PhoneMedia?.pick)), front: AppState.currentState === 'active',   // where iOS does not let this build ring it stays closed: nothing asks him, and Teach goes on saying that she cannot yet. The same with See on a phone that has no picker
});
rings(her, { port: makePhonePush(PhonePush), store: pushKeychain(SecureStore) });
const renews = makeRenew(PhoneRenew, { door: her.theDoor, talks: () => her.now().open });
let there = false;                                       // the first picture stands
const front = () => renews.front(there && AppState.currentState === 'active');
AppState.addEventListener('change', (s) => { her.front(s === 'active'); front(); if (s !== 'active') kept.flush(); });

const Leaf = PhonePageView;                              // a page of hers, whole; null where this build has no such part
const phone: Phone = {
  look: { now: looks.read, keep: looks.save },
  keyboard: (covers) => {
    const moves = Keyboard.addListener('keyboardWillChangeFrame', (e) => covers(Math.max(0, Dimensions.get('window').height - e.endCoordinates.screenY))), goes = Keyboard.addListener('keyboardWillHide', () => covers(0));
    return () => { moves.remove(); goes.remove(); };
  },
  tick: (kind) => PhoneLook?.tick(kind),
  settings: () => { void Linking.openSettings(); },
  copy: (words) => PhoneLook?.copy(words),
  pick: makePick(PhoneMedia),
  picture: (name, width, height) => <Image source={{ uri: name }} style={{ width, height }} />,      // each is its own address: the small picture of what he gives her lies on the phone, and one of hers holds its bytes (Her.file)
  ...(Leaf ? { leaf: (html, foot, there) => <Leaf style={{ flex: 1 }} html={html} insets={[0, foot]} onThere={there} /> } : {}),
  ...(PhoneRenew ? { renews } : {}),
  ...makeHand(PhoneHand),
  build: process.env.EXPO_PUBLIC_BUILD || 'none',        // the build's short commit id, given by the workflow at build time
};

takes(PhoneMedia, { first: () => Linking.getInitialURL(), each: (f) => { Linking.addEventListener('url', (e) => f(e.url)); } }, her.give);

const Clock = () => <StatusBar style={useLook().mode === 'dark' ? 'light' : 'dark'} />;
export default function App() {
  useEffect(() => { there = true; front(); }, []);
  return <Glass her={her} phone={phone}><Clock /></Glass>;
}
