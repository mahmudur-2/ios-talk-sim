// The screen (slice 1, "the pocket talk"): one screen of her talk, drawn from the talk machine (src/shell/talk.ts) on the phone's
// sound (modules/sound) and the press from outside (modules/outside). Her state, his line, her sentences, one note of plain words,
// Talk (Done while she listens) / End / send, and a settings sheet for her door's address and its service token, kept in the
// phone's Keychain (expo-secure-store) as "after the first unlock, this device only", never in the app; the sheet shows the
// build's short commit id. Her sound plays from memory; at each start the app deletes a file of her sound that an older build
// left in its cache (T15).
// The part names (testID) follow the mockups' CONTRACT.md part 2; the look belongs to slice 2.
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View, useColorScheme } from 'react-native';
import PhoneOutside from './modules/outside/index.ts';
import PhonePush from './modules/push/index.ts';
import PhoneSound from './modules/sound/index.ts';
import { FIRST_THEME, colorsOf } from './src/look/themes.ts';
import { makePhoneOutside } from './src/outside/phone.ts';
import { makePhonePush } from './src/push/phone.ts';
import { PUSH_OFF, makePush } from './src/push/push.ts';
import type { PushController, PushView } from './src/push/push.ts';
import { keychain } from './src/shell/keychain.ts';
import { addressOk } from './src/shell/shell.ts';
import type { Door } from './src/shell/shell.ts';
import { FIRST_VIEW, makeTalk, oldSound } from './src/shell/talk.ts';
import type { Talk, View as TalkView } from './src/shell/talk.ts';
import { makePhoneSound } from './src/sound/phone.ts';
import type { Connect, LineSocket } from './src/talk/talk-line.ts';

// T15 (A5): readable behind the lock after the first unlock, until the next restart; never moved to another device
const kept = keychain(SecureStore);
const BUILD = process.env.EXPO_PUBLIC_BUILD || 'none';   // the build's short commit id, given by the workflow at build time
const EMPTY: Door = { address: '', clientId: '', clientSecret: '' };
// React Native's WebSocket takes the headers as its third argument
const RNSocket = WebSocket as unknown as new (url: string, protocols: string[], options: { headers: Record<string, string> }) => LineSocket;
const connect: Connect = (url, protocols, headers) => new RNSocket(url, protocols, { headers });
const sound = makePhoneSound(PhoneSound);
const outside = makePhoneOutside(PhoneOutside);
const pushPort = makePhonePush(PhonePush);

export default function App() {
  const [door, setDoor] = useState<Door | null>(null);
  const [view, setView] = useState<TalkView>(FIRST_VIEW);
  const [text, setText] = useState('');
  const [form, setForm] = useState<Door | null>(null);   // the settings sheet is open while form is set
  const [bad, setBad] = useState('');   // why Save did not keep the door ('' while nothing is wrong)
  const [lost, setLost] = useState('');   // why the door was not read back from the Keychain at the start ('' while nothing is wrong)
  const [pushView, setPushView] = useState<PushView>(PUSH_OFF);
  const [pushNotice, setPushNotice] = useState('');
  const talk = useRef<Talk | null>(null);
  const push = useRef<PushController | null>(null);
  // the first frame already has the theme's page colour, light or dark as the phone is (the launch screen has it too: with-first-frame.js)
  const c = colorsOf(FIRST_THEME, useColorScheme());
  const page = [styles.page, { backgroundColor: c.page }], ink = { color: c.ink };

  useEffect(() => {
    // T15: a file that cannot be deleted now is tried again at the next start
    try { for (const f of Paths.cache.list()) if (f instanceof File && oldSound(f.name)) f.delete(); } catch {}
    kept.read().then((d) => { if (d) setDoor(d); })
      .catch((e) => setLost(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    if (!door) return;
    const t = makeTalk({ door, connect, sound, outside, show: setView, front: AppState.currentState === 'active' });
    const app = AppState.addEventListener('change', (s) => t.front(s === 'active'));   // T10, T14
    talk.current = t;
    return () => { talk.current = null; app.remove(); t.close(); setView(FIRST_VIEW); };
  }, [door?.address, door?.clientId, door?.clientSecret]);

  useEffect(() => {
    if (!door) return;
    const p = makePush({
      door,
      port: pushPort,
      enabled: Boolean(door.push),
      show: setPushView,
      onNotice: (n) => setPushNotice([n.title, n.body].filter(Boolean).join(': ')),
    });
    push.current = p;
    return () => { push.current = null; p.close(); setPushView(PUSH_OFF); };
  }, [door?.address, door?.clientId, door?.clientSecret]);

  useEffect(() => {
    if (!door || !push.current) return;
    void push.current.setEnabled(Boolean(door.push));
  }, [Boolean(door?.push)]);

  const save = async () => {
    if (!form) return;
    const d: Door = { address: form.address.trim(), clientId: form.clientId.trim(), clientSecret: form.clientSecret.trim(), ...(form.push ? { push: true } : {}) };
    if (!addressOk(d.address) || !d.clientId || !d.clientSecret) return setBad('Her address starts with https:// (plain http only for 127.0.0.1 or localhost), and both parts of the token are needed.');
    try { await kept.save(d); } catch (e) { return setBad(`The Keychain did not keep it: ${e instanceof Error ? e.message : String(e)}`); }
    setDoor(d);
    setForm(null);
  };
  const send = () => { if (talk.current?.send(text)) setText(''); };

  return (
    <View style={page}>
      <View style={styles.row}>
        <Text style={ink} testID="thread.status.text">{door ? view.line : lost ? `no address: the Keychain did not give it back (${lost})` : 'no address'}</Text>
        <Pressable testID="settings.open" style={styles.button} onPress={() => { setBad(''); setForm(door ?? EMPTY); }}><Text style={ink}>Settings</Text></Pressable>
      </View>
      <Text testID="voice.state" style={[styles.state, ink]}>{view.state}</Text>
      <Text style={ink} testID="thread.note">{view.note}</Text>
      <View style={styles.row}>
        <Pressable testID="composer.talk" style={styles.button} onPress={() => void talk.current?.talk()}><Text style={ink}>{view.state === 'listening' ? 'Done' : 'Talk'}</Text></Pressable>
        <Pressable testID="voice.end" style={styles.button} onPress={() => talk.current?.end()}><Text style={ink}>End</Text></Pressable>
      </View>
      <View style={styles.row}>
        <TextInput testID="composer.field" style={[styles.field, styles.grow, ink]}value={text} onChangeText={setText} placeholder="Type to her" autoCorrect={false} />
        <Pressable testID="composer.send" style={styles.button} onPress={send}><Text style={ink}>Send</Text></Pressable>
      </View>
      <Text style={ink} testID="voice.said">{view.his}</Text>
      <Text style={ink} testID="voice.words">{view.her.join(' ')}</Text>
      {pushNotice !== '' && <Text style={ink} testID="push.notice">{pushNotice}</Text>}
      <Modal visible={form !== null} presentationStyle="pageSheet" animationType="slide" onRequestClose={() => setForm(null)}>
        <View testID="sheet" style={page}>
          <TextInput testID="settings.address" style={[styles.field, ink]} value={form?.address} onChangeText={(address) => form && setForm({ ...form, address })}
            placeholder="https://her door" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <TextInput testID="settings.clientId" style={[styles.field, ink]} value={form?.clientId} onChangeText={(clientId) => form && setForm({ ...form, clientId })}
            placeholder="client id" autoCapitalize="none" autoCorrect={false} />
          <TextInput testID="settings.clientSecret" style={[styles.field, ink]} value={form?.clientSecret} onChangeText={(clientSecret) => form && setForm({ ...form, clientSecret })}
            placeholder="client secret" autoCapitalize="none" autoCorrect={false} secureTextEntry />
          <View style={styles.row}>
            <Text style={ink}>Push notifications</Text>
            <Switch testID="settings.push" value={Boolean(form?.push)} onValueChange={(pushOn) => { if (form) setForm({ ...form, push: pushOn }); }} />
          </View>
          {pushView.status !== 'off' && <Text style={ink} testID="settings.push.status">{pushView.detail || pushView.status}</Text>}
          {bad !== '' && <Text style={ink} testID="settings.error">{bad}</Text>}
          <Pressable testID="settings.save" style={styles.button} onPress={save}><Text style={ink}>Save</Text></Pressable>
          <Text style={ink} testID="settings.build">{BUILD}</Text>
        </View>
      </Modal>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 64, paddingHorizontal: 20, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  state: { fontSize: 24 },
  button: { paddingVertical: 10, paddingHorizontal: 16, borderWidth: 1, borderColor: '#999', borderRadius: 8 },
  grow: { flex: 1 },
  field: { minHeight: 44,borderWidth: 1, borderColor: '#999', borderRadius: 8, paddingHorizontal: 10 },
});
