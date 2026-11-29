// The shell (stage A): one screen of her talk line, drawn from shell.ts. Her state, his line, her sentences, talk / send / stop,
// and a settings sheet for her door's address and its service token, kept in the phone's Keychain (expo-secure-store), never
// in the app. Her sound: each piece as a WAV file in the app's cache, played by expo-audio; its end is the piece's `played`.
// The part names (testID) follow the mockups' CONTRACT.md part 2; the look belongs to stage B.
import { createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FIRST, addressOk, makeShell, wav } from './src/shell/shell.ts';
import type { Door, Screen, Shell } from './src/shell/shell.ts';
import type { Connect, LineSocket, Piece } from './src/talk/talk-line.ts';

const KEY = 'door';   // one Keychain item: the address and the token, as JSON
const EMPTY: Door = { address: '', clientId: '', clientSecret: '' };
// React Native's WebSocket takes the headers as its third argument
const RNSocket = WebSocket as unknown as new (url: string, protocols: string[], options: { headers: Record<string, string> }) => LineSocket;
const connect: Connect = (url, protocols, headers) => new RNSocket(url, protocols, { headers });

export default function App() {
  const [door, setDoor] = useState<Door | null>(null);
  const [screen, setScreen] = useState<Screen>(FIRST);
  const [text, setText] = useState('');
  const [form, setForm] = useState<Door | null>(null);   // the settings sheet is open while form is set
  const [bad, setBad] = useState('');   // why Save did not keep the door ('' while nothing is wrong)
  const [lost, setLost] = useState('');   // why the door was not read back from the Keychain at the start ('' while nothing is wrong)
  const shell = useRef<Shell | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((j) => { if (j) setDoor(JSON.parse(j)); })
      .catch((e) => setLost(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    if (!door) return;
    const player = createAudioPlayer(null);
    let file: File | null = null, playing: Piece | null = null;   // playing: the piece the player was given last
    const s = makeShell({ door, connect, show: setScreen, player: {
      start(p) {
        playing = p;
        const old = file;
        file = new File(Paths.cache, `her-${p.turn}-${p.id}-${p.seq}.wav`);
        file.writeSync(wav(p.pcm, p.sampleRate));
        player.replace({ uri: file.uri });
        player.play();
        old?.delete();
      },
      halt: () => player.pause(),
    } });
    const sub = player.addListener('playbackStatusUpdate', (st) => { if (st.didJustFinish && playing) s.ended(playing); });
    shell.current = s;
    return () => { shell.current = null; s.close(); sub.remove(); player.remove(); file?.delete(); setScreen(FIRST); };
  }, [door]);

  const save = async () => {
    if (!form) return;
    const d = { address: form.address.trim(), clientId: form.clientId.trim(), clientSecret: form.clientSecret.trim() };
    if (!addressOk(d.address) || !d.clientId || !d.clientSecret) return setBad('Her address starts with https:// (plain http only for 127.0.0.1 or localhost), and both parts of the token are needed.');
    try { await SecureStore.setItemAsync(KEY, JSON.stringify(d)); } catch (e) { return setBad(`The Keychain did not keep it: ${e instanceof Error ? e.message : String(e)}`); }
    setDoor(d);
    setForm(null);
  };
  const send = () => { if (shell.current?.send(text)) setText(''); };

  return (
    <View style={styles.page}>
      <View style={styles.row}>
        <Text testID="thread.status.text">{door ? screen.line : lost ? `no address: the Keychain did not give it back (${lost})` : 'no address'}</Text>
        <Pressable testID="settings.open" style={styles.button} onPress={() => { setBad(''); setForm(door ?? EMPTY); }}><Text>Settings</Text></Pressable>
      </View>
      <Text testID="voice.state" style={styles.state}>{screen.state}</Text>
      <View style={styles.row}>
        <Pressable testID="composer.talk" style={styles.button} onPress={() => shell.current?.talk()}><Text>Talk</Text></Pressable>
        <Pressable testID="voice.end" style={styles.button} onPress={() => shell.current?.stop()}><Text>Stop</Text></Pressable>
      </View>
      <View style={styles.row}>
        <TextInput testID="composer.field" style={[styles.field, styles.grow]}value={text} onChangeText={setText} placeholder="Type to her" autoCorrect={false} />
        <Pressable testID="composer.send" style={styles.button} onPress={send}><Text>Send</Text></Pressable>
      </View>
      <Text testID="voice.said">{screen.his}</Text>
      <Text testID="voice.words">{screen.her.join(' ')}</Text>
      <Modal visible={form !== null} presentationStyle="pageSheet" animationType="slide" onRequestClose={() => setForm(null)}>
        <View testID="sheet" style={styles.page}>
          <TextInput testID="settings.address" style={styles.field} value={form?.address} onChangeText={(address) => form && setForm({ ...form, address })}
            placeholder="https://her door" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <TextInput testID="settings.clientId" style={styles.field} value={form?.clientId} onChangeText={(clientId) => form && setForm({ ...form, clientId })}
            placeholder="client id" autoCapitalize="none" autoCorrect={false} />
          <TextInput testID="settings.clientSecret" style={styles.field} value={form?.clientSecret} onChangeText={(clientSecret) => form && setForm({ ...form, clientSecret })}
            placeholder="client secret" autoCapitalize="none" autoCorrect={false} secureTextEntry />
          {bad !== '' && <Text testID="settings.error">{bad}</Text>}
          <Pressable testID="settings.save" style={styles.button} onPress={save}><Text>Save</Text></Pressable>
        </View>
      </Modal>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff', paddingTop: 64, paddingHorizontal: 20, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  state: { fontSize: 24 },
  button: { paddingVertical: 10, paddingHorizontal: 16, borderWidth: 1, borderColor: '#999', borderRadius: 8 },
  grow: { flex: 1 },
  field: { minHeight: 44,borderWidth: 1, borderColor: '#999', borderRadius: 8, paddingHorizontal: 10 },
});
