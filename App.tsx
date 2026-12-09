// One screen for her unified thread + 8 themes & smooth feel (slices 1 & 2):
// - Scrollable thread of typed and spoken turns with history (row 12), wipe (row 13), always-shown way-back hold (row 9),
//   and 12-hour US Eastern timestamps (src/time/eastern.ts).
// - 8-theme switcher (exact order & names from src/look/themes.ts) persisted synchronously via UserDefaults + file fallback
//   so both native rootView (with-first-frame.js) and first JS paint start in the chosen theme with no flash.
// - Palette, glass blur (GlassSurface), voice light (VoiceLight), and motion tokens applied across thread, voice light,
//   composer, and settings sheet using ONLY tokens from src/look/themes.ts, respecting reduce-motion.
// Existing Maestro testIDs (F1-F8) remain intact.
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme } from 'react-native';
import { PhoneLook } from './modules/look/index.ts';
import PhoneOutside from './modules/outside/index.ts';
import PhonePush from './modules/push/index.ts';
import PhoneSound from './modules/sound/index.ts';
import { makeThemeStore, resolveMode } from './src/look/store.ts';
import { THEMES, colorsOf } from './src/look/themes.ts';
import type { ThemeId } from './src/look/themes.ts';
import { makePhoneOutside } from './src/outside/phone.ts';
import { makePhonePush } from './src/push/phone.ts';
import { PUSH_OFF, makePush } from './src/push/push.ts';
import type { PushController, PushView } from './src/push/push.ts';
import { keychain } from './src/shell/keychain.ts';
import { addressOk } from './src/shell/shell.ts';
import type { Door } from './src/shell/shell.ts';
import { FIRST_VIEW, makeTalk, oldSound } from './src/shell/talk.ts';
import type { Talk, View as TalkView } from './src/shell/talk.ts';
import { FIRST_THREAD, canShow, formatStamp } from './src/shell/thread.ts';
import type { ThreadItem, ThreadView } from './src/shell/thread.ts';
import { makePhoneSound } from './src/sound/phone.ts';
import type { Connect, LineSocket } from './src/talk/talk-line.ts';
import { GlassSurface } from './src/ui/GlassSurface.tsx';
import { MotionButton } from './src/ui/MotionButton.tsx';
import { ThemeSwitcher } from './src/ui/ThemeSwitcher.tsx';
import { VoiceLight } from './src/ui/VoiceLight.tsx';
import { useReduceMotion } from './src/ui/useReduceMotion.ts';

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

const themeStore = makeThemeStore(PhoneLook, {
  readSync: () => {
    const f = new File(Paths.document, 'theme.txt');
    return f.exists ? f.textSync() : null;
  },
  writeSync: (value) => {
    const f = new File(Paths.document, 'theme.txt');
    if (!f.exists) f.create({ overwrite: true });
    f.writeSync(value);
  },
});

export default function App() {
  // Synchronous read before first paint: app starts in the stored theme with zero flash.
  const [themeId, setThemeId] = useState<ThemeId>(() => themeStore.read());
  const [door, setDoor] = useState<Door | null>(null);
  const [view, setView] = useState<TalkView>(FIRST_VIEW);
  const [thread, setThread] = useState<ThreadView>(FIRST_THREAD);
  const [text, setText] = useState('');
  const [focusedField, setFocusedField] = useState(false);
  const [form, setForm] = useState<Door | null>(null);   // the settings sheet is open while form is set
  const [bad, setBad] = useState('');   // why Save did not keep the door ('' while nothing is wrong)
  const [lost, setLost] = useState('');   // why the door was not read back from the Keychain at the start ('' while nothing is wrong)
  const [pushView, setPushView] = useState<PushView>(PUSH_OFF);
  const [pushNotice, setPushNotice] = useState('');
  const [wayBackHint, setWayBackHint] = useState('');
  const talk = useRef<Talk | null>(null);
  const push = useRef<PushController | null>(null);
  const listRef = useRef<FlatList<ThreadItem> | null>(null);
  const prevLen = useRef(0);

  const scheme = useColorScheme();
  const mode = resolveMode(themeId, scheme);
  const theme = THEMES[themeId];
  const c = colorsOf(themeId, mode);
  const reduceMotion = useReduceMotion();

  const page = [styles.page, { backgroundColor: c.page }];
  const ink = { color: c.ink };
  const sub = { color: c.sub };
  const btn = [styles.button, { borderColor: c.line, backgroundColor: c.surface }];

  useEffect(() => {
    // T15: a file that cannot be deleted now is tried again at the next start
    try { for (const f of Paths.cache.list()) if (f instanceof File && oldSound(f.name)) f.delete(); } catch {}
    kept.read().then((d) => { if (d) setDoor(d); })
      .catch((e) => setLost(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    if (!door) return;
    const t = makeTalk({
      door,
      connect,
      sound,
      outside,
      show: setView,
      onThread: setThread,
      front: AppState.currentState === 'active',
    });
    const app = AppState.addEventListener('change', (s) => t.front(s === 'active'));   // T10, T14
    talk.current = t;
    return () => { talk.current = null; app.remove(); t.close(); setView(FIRST_VIEW); setThread(FIRST_THREAD); };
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

  useEffect(() => {
    if (thread.items.length > prevLen.current && thread.items.length > 0) {
      listRef.current?.scrollToEnd({ animated: !reduceMotion });
    }
    prevLen.current = thread.items.length;
  }, [thread.items.length, reduceMotion]);

  const chooseTheme = (id: ThemeId) => {
    setThemeId(themeStore.save(id));
  };

  const save = async () => {
    if (!form) return;
    const d: Door = { address: form.address.trim(), clientId: form.clientId.trim(), clientSecret: form.clientSecret.trim(), ...(form.push ? { push: true } : {}) };
    if (!addressOk(d.address) || !d.clientId || !d.clientSecret) return setBad('Her address starts with https:// (plain http only for 127.0.0.1 or localhost), and both parts of the token are needed.');
    try { await kept.save(d); } catch (e) { return setBad(`The Keychain did not keep it: ${e instanceof Error ? e.message : String(e)}`); }
    setDoor(d);
    setForm(null);
  };
  const send = () => { if (talk.current?.send(text)) setText(''); };
  const triggerWayBack = () => {
    setWayBackHint('');
    if (!talk.current) return setWayBackHint('Save her address in Settings first.');
    void talk.current.wayBack();
  };

  const renderItem = ({ item }: { item: ThreadItem }) => {
    const his = item.who === 'his';
    return (
      <View
        testID={`thread.item.${item.id}`}
        style={[
          styles.bubble,
          his
            ? { alignSelf: 'flex-end', backgroundColor: c.his, borderColor: c.line }
            : { alignSelf: 'flex-start', backgroundColor: c.her, borderColor: c.herLine },
        ]}
      >
        <View style={styles.metaRow}>
          <Text style={[styles.meta, { color: his ? c.onHis : c.sub }]}>
            {his ? 'You' : 'Her'} · {item.origin}
          </Text>
          <Text testID={`thread.time.${item.id}`} style={[styles.meta, { color: his ? c.onHis : c.sub }]}>
            {formatStamp(item.at)}
          </Text>
        </View>
        <Text style={[styles.body, { color: his ? c.onHis : c.onHer }]}>{item.text}</Text>
      </View>
    );
  };

  const wayBackNote = thread.wayBack.detail || wayBackHint;

  return (
    <View style={page} testID="app.root">
      <GlassSurface role="bar" theme={theme} colors={c} mode={mode} style={styles.topBar}>
        <View style={styles.row}>
          <View style={styles.statusGroup}>
            <View style={[styles.statusDot, { backgroundColor: door && view.line === 'open' ? c.ok : c.bad }]} />
            <Text style={ink} testID="thread.status.text">{door ? view.line : lost ? `no address: the Keychain did not give it back (${lost})` : 'no address'}</Text>
          </View>
          <View style={styles.actions}>
            {canShow('way-back', thread) && (
              <MotionButton
                testID="wayback.button"
                theme={theme}
                reduceMotion={reduceMotion}
                style={[styles.button, { borderColor: c.signal, backgroundColor: c.signalSoft }]}
                delayLongPress={800}
                onPress={() => setWayBackHint('Hold Way back to return to the version before.')}
                onLongPress={triggerWayBack}
              >
                <Text style={{ color: c.signalInk }}>Way back</Text>
              </MotionButton>
            )}
            <MotionButton testID="settings.open" theme={theme} reduceMotion={reduceMotion} style={btn} onPress={() => { setBad(''); setForm(door ?? EMPTY); }}>
              <Text style={ink}>Settings</Text>
            </MotionButton>
          </View>
        </View>
      </GlassSurface>

      {wayBackNote !== '' && (
        <GlassSurface role="notif" theme={theme} colors={c} mode={mode} style={styles.banner}>
          <Text testID="wayback.status" style={[styles.small, { color: thread.wayBack.status === 'error' ? c.badInk : thread.wayBack.status === 'ok' ? c.okInk : c.signalInk }]}>
            {wayBackNote}
          </Text>
        </GlassSurface>
      )}

      <GlassSurface role="card" theme={theme} colors={c} mode={mode} style={styles.voiceCard}>
        <View style={styles.row}>
          <View style={styles.voiceLeft}>
            <VoiceLight testID="voice.light" state={view.state} theme={theme} colors={c} reduceMotion={reduceMotion} />
            <Text testID="voice.state" style={[styles.state, ink]}>{view.state}</Text>
          </View>
          <View style={styles.actions}>
            <MotionButton
              testID="composer.talk"
              theme={theme}
              reduceMotion={reduceMotion}
              style={[
                styles.button,
                view.state === 'listening'
                  ? { backgroundColor: c.accent, borderColor: c.accent }
                  : { backgroundColor: c.raised, borderColor: c.line },
              ]}
              onPress={() => void talk.current?.talk()}
            >
              <Text style={{ color: view.state === 'listening' ? c.onAccent : c.ink }}>
                {view.state === 'listening' ? 'Done' : 'Talk'}
              </Text>
            </MotionButton>
            <MotionButton testID="voice.end" theme={theme} reduceMotion={reduceMotion} style={btn} onPress={() => talk.current?.end()}>
              <Text style={ink}>End</Text>
            </MotionButton>
          </View>
        </View>
        <Text style={[styles.small, sub]} testID="thread.note">{view.note}</Text>
        <Text style={[styles.small, ink]} testID="voice.said">{view.his}</Text>
        <Text style={[styles.small, ink]} testID="voice.words">{view.her.join(' ')}</Text>
      </GlassSurface>

      {pushNotice !== '' && (
        <GlassSurface role="notif" theme={theme} colors={c} mode={mode} style={styles.banner}>
          <Text style={[styles.small, ink]} testID="push.notice">{pushNotice}</Text>
        </GlassSurface>
      )}

      <FlatList
        ref={listRef}
        testID="thread.list"
        style={styles.thread}
        contentContainerStyle={styles.threadContent}
        data={thread.items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={thread.more ? (
          <MotionButton
            testID="thread.earlier"
            theme={theme}
            reduceMotion={reduceMotion}
            style={[styles.earlier, { borderColor: c.line, backgroundColor: c.soft }]}
            onPress={() => talk.current?.loadEarlier()}
            disabled={thread.loadingHistory}
          >
            <Text style={sub}>{thread.loadingHistory ? 'Loading...' : 'Load earlier'}</Text>
          </MotionButton>
        ) : undefined}
        ListEmptyComponent={<Text style={[styles.empty, sub]} testID="thread.empty">Talk or type — both stay in one thread.</Text>}
      />

      <GlassSurface role="bar" theme={theme} colors={c} mode={mode} style={styles.composer}>
        <View style={styles.row}>
          <TextInput
            testID="composer.field"
            style={[
              styles.field,
              styles.grow,
              ink,
              { borderColor: focusedField ? c.focus : c.line, backgroundColor: c.surface },
            ]}
            value={text}
            onChangeText={setText}
            onFocus={() => setFocusedField(true)}
            onBlur={() => setFocusedField(false)}
            placeholder="Type to her"
            placeholderTextColor={c.sub}
            autoCorrect={false}
          />
          <MotionButton
            testID="composer.send"
            theme={theme}
            reduceMotion={reduceMotion}
            style={[styles.button, { backgroundColor: c.accent, borderColor: c.accent }]}
            onPress={send}
          >
            <Text style={{ color: c.onAccent }}>Send</Text>
          </MotionButton>
        </View>
      </GlassSurface>

      <Modal visible={form !== null} presentationStyle="pageSheet" animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => setForm(null)}>
        <GlassSurface role="sheet" theme={theme} colors={c} mode={mode} style={styles.sheetWrap}>
          <ScrollView testID="sheet" contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            <View style={styles.row}>
              <Text style={[styles.sheetTitle, ink]}>Settings</Text>
              <MotionButton testID="settings.close" theme={theme} reduceMotion={reduceMotion} style={btn} onPress={() => setForm(null)}>
                <Text style={ink}>Close</Text>
              </MotionButton>
            </View>
            <TextInput testID="settings.address" style={[styles.field, ink, { borderColor: c.line, backgroundColor: c.surface }]} value={form?.address} onChangeText={(address) => form && setForm({ ...form, address })}
              placeholder="https://her door" placeholderTextColor={c.sub} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <TextInput testID="settings.clientId" style={[styles.field, ink, { borderColor: c.line, backgroundColor: c.surface }]} value={form?.clientId} onChangeText={(clientId) => form && setForm({ ...form, clientId })}
              placeholder="client id" placeholderTextColor={c.sub} autoCapitalize="none" autoCorrect={false} />
            <TextInput testID="settings.clientSecret" style={[styles.field, ink, { borderColor: c.line, backgroundColor: c.surface }]} value={form?.clientSecret} onChangeText={(clientSecret) => form && setForm({ ...form, clientSecret })}
              placeholder="client secret" placeholderTextColor={c.sub} autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <View style={styles.row}>
              <Text style={ink}>Push notifications</Text>
              <Switch
                testID="settings.push"
                value={Boolean(form?.push)}
                trackColor={{ false: c.soft, true: c.accent }}
                thumbColor={c.raised}
                onValueChange={(pushOn) => { if (form) setForm({ ...form, push: pushOn }); }}
              />
            </View>
            {pushView.status !== 'off' && <Text style={ink} testID="settings.push.status">{pushView.detail || pushView.status}</Text>}
            {bad !== '' && <Text style={{ color: c.badInk }} testID="settings.error">{bad}</Text>}
            <MotionButton testID="settings.save" theme={theme} reduceMotion={reduceMotion} style={[styles.button, styles.saveBtn, { backgroundColor: c.accent, borderColor: c.accent }]} onPress={save}>
              <Text style={{ color: c.onAccent }}>Save</Text>
            </MotionButton>
            <Text style={sub} testID="settings.build">{BUILD}</Text>
            <ThemeSwitcher
              selected={themeId}
              mode={mode}
              theme={theme}
              colors={c}
              reduceMotion={reduceMotion}
              onSelect={chooseTheme}
            />
          </ScrollView>
        </GlassSurface>
      </Modal>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 52, paddingBottom: 20, paddingHorizontal: 14, gap: 10 },
  topBar: { padding: 10, borderRadius: 14, borderWidth: 1 },
  statusGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  voiceCard: { padding: 12, borderRadius: 14, borderWidth: 1, gap: 4 },
  voiceLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  banner: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  state: { fontSize: 20, fontWeight: '600' },
  small: { fontSize: 13 },
  button: { paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  saveBtn: { paddingVertical: 11 },
  grow: { flex: 1 },
  field: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12 },
  thread: { flex: 1 },
  threadContent: { gap: 10, paddingVertical: 4 },
  bubble: { maxWidth: '88%', padding: 10, borderRadius: 12, borderWidth: 1, gap: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  meta: { fontSize: 11 },
  body: { fontSize: 15, lineHeight: 21 },
  earlier: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, marginBottom: 6 },
  empty: { textAlign: 'center', paddingVertical: 24, fontSize: 14 },
  composer: { padding: 10, borderRadius: 14, borderWidth: 1 },
  sheetWrap: { flex: 1 },
  sheetContent: { paddingTop: 28, paddingBottom: 40, paddingHorizontal: 18, gap: 12 },
  sheetTitle: { fontSize: 22, fontWeight: '700' },
});
