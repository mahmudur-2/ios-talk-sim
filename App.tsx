// One screen for her unified thread + 8 themes & smooth feel + job handoff & approval card (slices 1, 2, 3):
// - Scrollable thread of typed, spoken, and job turns with history (row 12), wipe (row 13), always-shown way-back hold (row 9),
//   and 12-hour US Eastern timestamps (src/time/eastern.ts).
// - 8-theme switcher (exact order & names from src/look/themes.ts) persisted synchronously via UserDefaults + file fallback
//   so both native rootView (with-first-frame.js) and first JS paint start in the chosen theme with no flash.
// - Palette, glass blur (GlassSurface), voice light (VoiceLight), and motion tokens applied across thread, voice light,
//   composer, approval card, and settings sheet using ONLY tokens from src/look/themes.ts, respecting reduce-motion.
// - Screenshot picker (modules/media PHPickerViewController) & in-memory voice-note capture (src/jobs/voice-note.ts) posting
//   to POST /companion/toss (row 11) with idempotent retry, approval card (row 10), and job results back in the thread (row 15).
// Existing Maestro testIDs (F1-F8) remain intact.
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PhoneLook } from './modules/look/index.ts';
import PhoneMedia from './modules/media/index.ts';
import PhoneOutside from './modules/outside/index.ts';
import PhonePush from './modules/push/index.ts';
import PhoneSound from './modules/sound/index.ts';
import { FIRST_APPROVAL, makeApproval } from './src/jobs/approval.ts';
import type { ApprovalController, ApprovalView } from './src/jobs/approval.ts';
import { makeMediaPicker } from './src/jobs/media.ts';
import { makeTossQueue, pickJobBanner } from './src/jobs/toss.ts';
import type { JobRecord, TossQueue } from './src/jobs/toss.ts';
import { FIRST_VOICE_NOTE, makeVoiceNote } from './src/jobs/voice-note.ts';
import type { VoiceNoteRecorder, VoiceNoteState } from './src/jobs/voice-note.ts';
import { makeThemeStore } from './src/look/store.ts';
import type { Look } from './src/look/store.ts';
import { THEMES, colorsOf } from './src/look/themes.ts';
import { makePhoneOutside } from './src/outside/phone.ts';
import { makePhonePush } from './src/push/phone.ts';
import { PUSH_OFF, makePush } from './src/push/push.ts';
import type { PushController, PushView } from './src/push/push.ts';
import { makeTalkGate } from './src/shell/boot.ts';
import type { TalkGate } from './src/shell/boot.ts';
import { keychain, pushKeychain } from './src/shell/keychain.ts';
import { addressOk, tidyDoor } from './src/shell/shell.ts';
import type { Door } from './src/shell/shell.ts';
import { FIRST_VIEW, N9, makeTalk, oldSound } from './src/shell/talk.ts';
import type { Talk, View as TalkView } from './src/shell/talk.ts';
import { FIRST_THREAD, canShow, formatStamp, shouldScrollToEnd } from './src/shell/thread.ts';
import type { ThreadItem, ThreadView } from './src/shell/thread.ts';
import { makePhoneSound } from './src/sound/phone.ts';
import { shareSound } from './src/sound/share.ts';
import type { Connect, LineSocket } from './src/talk/talk-line.ts';
import { ApprovalCard } from './src/ui/ApprovalCard.tsx';
import { GlassSurface } from './src/ui/GlassSurface.tsx';
import { MotionButton } from './src/ui/MotionButton.tsx';
import { ThemeSwitcher } from './src/ui/ThemeSwitcher.tsx';
import { VoiceLight } from './src/ui/VoiceLight.tsx';
import { useReduceMotion } from './src/ui/useReduceMotion.ts';

// T15 (A5): readable behind the lock after the first unlock, until the next restart; never moved to another device
const kept = keychain(SecureStore);
const pushKept = pushKeychain(SecureStore);
const BUILD = process.env.EXPO_PUBLIC_BUILD || 'none';   // the build's short commit id, given by the workflow at build time
const EMPTY: Door = { address: '', clientId: '', clientSecret: '' };
// React Native's WebSocket takes the headers as its third argument
const RNSocket = WebSocket as unknown as new (url: string, protocols: string[], options: { headers: Record<string, string> }) => LineSocket;
const connect: Connect = (url, protocols, headers) => new RNSocket(url, protocols, { headers });
const sound = makePhoneSound(PhoneSound);
const sharedSound = shareSound(sound);
const talkSound = sharedSound.port('talk');
const noteSound = sharedSound.port('note');
const outside = makePhoneOutside(PhoneOutside);
const pushPort = makePhonePush(PhonePush);
const mediaPicker = makeMediaPicker(PhoneMedia, async () => {
  const picked = await File.pickFileAsync({ mimeTypes: 'image/*' });
  if (picked.canceled || !picked.result) return { ok: false, canceled: true };
  const base64 = await picked.result.base64();
  return { ok: true, base64, bytes: picked.result.size, name: picked.result.name };
});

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
  const [look, setLook] = useState<Look>(() => themeStore.read());
  const [door, setDoor] = useState<Door | null>(null);
  const [ready, setReady] = useState(false);   // the Keychain has answered: with no door now, he has to type it
  const [view, setView] = useState<TalkView>(FIRST_VIEW);
  const [thread, setThread] = useState<ThreadView>(FIRST_THREAD);
  const [approval, setApproval] = useState<ApprovalView>(FIRST_APPROVAL);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [voiceNote, setVoiceNote] = useState<VoiceNoteState>(FIRST_VOICE_NOTE);
  const [jobHint, setJobHint] = useState('');
  const [text, setText] = useState('');
  const [focusedField, setFocusedField] = useState(false);
  const [form, setForm] = useState<Door | null>(null);   // the settings sheet is open while form is set
  const [bad, setBad] = useState('');   // why Save did not keep the door ('' while nothing is wrong)
  const [lost, setLost] = useState('');   // why the door was not read back from the Keychain at the start ('' while nothing is wrong)
  const [pushView, setPushView] = useState<PushView>(PUSH_OFF);
  const [pushNotice, setPushNotice] = useState('');
  const [wayBackHint, setWayBackHint] = useState('');
  const talk = useRef<Talk | null>(null);
  const talkGate = useRef<TalkGate | null>(null);
  if (!talkGate.current) talkGate.current = makeTalkGate();
  const push = useRef<PushController | null>(null);
  const toss = useRef<TossQueue | null>(null);
  const approvalCtrl = useRef<ApprovalController | null>(null);
  const recorder = useRef<VoiceNoteRecorder | null>(null);
  const listRef = useRef<FlatList<ThreadItem> | null>(null);
  const prevItems = useRef<readonly ThreadItem[]>([]);
  const atEnd = useRef(true), toEnd = useRef(true);   // he sees the last line; the list goes to its end when its size changes, until he drags it

  const { id: themeId, mode } = look;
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
    kept.read()
      .then((d) => {
        talkGate.current?.doorResolved(Boolean(d));
        if (d) setDoor(d);
        setReady(true);
      })
      .catch((e) => {
        talkGate.current?.doorResolved(false);
        setLost(e instanceof Error ? e.message : String(e));
        setReady(true);
      });
  }, []);

  useEffect(() => {
    const rec = makeVoiceNote({
      sound: noteSound,
      canStart: () => !talk.current?.isVoiceOpen(),
      show: setVoiceNote,
    });
    recorder.current = rec;
    return () => { recorder.current = null; rec.close(); setVoiceNote(FIRST_VOICE_NOTE); };
  }, []);

  const syncJobsToTalk = (nextJobs: readonly JobRecord[], target: Talk | null) => {
    for (const job of nextJobs) {
      if (job.status === 'sending' || job.status === 'retry-wait' || job.status === 'accepted' || job.status === 'done' || job.status === 'failed') {
        const label = job.kind === 'picture' ? 'Screenshot' : job.kind === 'ramble' ? 'Voice note' : 'Job';
        target?.appendItem({
          id: `job-${job.key}`,
          who: 'his',
          text: job.words ? `${label}: ${job.words}` : `${label} handed to her`,
          at: job.createdAt,
          origin: 'job',
          ...(job.id ? { jobId: job.id } : {}),
          jobStatus: job.status,
        });
      }
    }
  };

  useEffect(() => () => {
    toss.current?.close();
    toss.current = null;
    push.current?.close();
    push.current = null;
  }, []);

  useEffect(() => {
    if (!door) return;
    let talkRef: Talk | null = null;
    if (!toss.current) {
      toss.current = makeTossQueue({
        door,
        onChange: (nextJobs) => {
          setJobs(nextJobs);
          syncJobsToTalk(nextJobs, talk.current);
        },
      });
    } else {
      toss.current.updateDoor(door);
    }
    const queue = toss.current;
    const appApproval = makeApproval({
      send: (j) => talkRef?.sendNeed(j) ?? false,
      onChange: setApproval,
    });
    const t = makeTalk({
      door,
      connect,
      sound: talkSound,
      outside,
      canTalk: () => !recorder.current?.isActive(),
      onRestoreText: (unsent) => setText((cur) => (cur.trim() ? cur : unsent)),
      show: setView,
      onThread: setThread,
      onNeed: (e) => {
        appApproval.receive(e);
        if (e.type === 'job') queue.applyJobResult(e);
        else if (e.type === 'wipe') queue.applyWipe(e.lines);
      },
      front: AppState.currentState === 'active',
    });
    talkRef = t;
    const app = AppState.addEventListener('change', (s) => {
      const active = s === 'active';
      t.front(active);   // T10, T14
      if (active) void push.current?.flushPendingDeletes();
    });
    talk.current = t;
    approvalCtrl.current = appApproval;
    syncJobsToTalk(queue.list(), t);
    talkGate.current?.attach(t);
    return () => {
      talkGate.current?.detach(t);
      talk.current = null;
      approvalCtrl.current = null;
      app.remove();
      appApproval.reset();
      t.close();
      setView(FIRST_VIEW);
      setThread(FIRST_THREAD);
      setApproval(FIRST_APPROVAL);
    };
  }, [door?.address, door?.clientId, door?.clientSecret]);

  useEffect(() => {
    if (!door) return;
    if (!push.current) {
      push.current = makePush({
        door,
        port: pushPort,
        enabled: Boolean(door.push),
        store: pushKept,
        show: setPushView,
        onNotice: (n) => setPushNotice([n.title, n.body].filter(Boolean).join(': ')),
      });
    } else {
      void push.current.update(door, Boolean(door.push));
    }
  }, [door?.address, door?.clientId, door?.clientSecret, Boolean(door?.push)]);

  useEffect(() => {
    // a new line always; a line that grows only while he sees the end. The list scrolls when its new size is known (goToEnd)
    const prev = prevItems.current, fresh = prev.at(-1)?.id !== thread.items.at(-1)?.id;
    toEnd.current = shouldScrollToEnd(prev, thread.items) && (fresh || atEnd.current);
    prevItems.current = thread.items;
  }, [thread.items]);
  const goToEnd = () => { if (toEnd.current) listRef.current?.scrollToEnd({ animated: !reduceMotion }); };

  const chooseLook = (next: Look) => setLook(themeStore.save(next));

  const setup = ready && !door;   // nothing works yet: every control leads to Settings
  const openSettings = () => { setBad(''); setForm(door ?? EMPTY); };

  const save = async () => {
    if (!form) return;
    const d = tidyDoor(form);
    setForm(d);   // he sees what is kept
    if (!addressOk(d.address)) return setBad('Her address is not right. It looks like https://name.example, with nothing behind it.');
    if (!d.clientId || !d.clientSecret) return setBad(`Part ${d.clientId ? 2 : 1} of the key is missing.`);
    try { await kept.save(d); } catch (e) { return setBad(`The Keychain did not keep it: ${e instanceof Error ? e.message : String(e)}`); }
    setDoor(d);
    setForm(null);
  };
  const send = () => {
    if (setup) return openSettings();
    if (talk.current?.send(text)) {
      setText('');
      Keyboard.dismiss();
    }
  };
  const triggerWayBack = () => {
    setWayBackHint('');
    if (!talk.current) return setWayBackHint('Save her address in Settings first.');
    void talk.current.wayBack();
  };

  const pickScreenshot = async () => {
    setJobHint('');
    if (!toss.current) return setJobHint('Save her address in Settings first.');
    const picked = await mediaPicker.pickScreenshot(true);
    if (!picked.ok) {
      if (!picked.canceled) setJobHint(picked.detail);
      return;
    }
    const words = text.trim();
    toss.current.submit({ kind: 'picture', from: 'iphone-screenshot', words, body: picked.base64 });
    if (words) setText('');
  };

  const toggleVoiceNote = async () => {
    setJobHint('');
    if (!toss.current) return setJobHint('Save her address in Settings first.');
    if (!recorder.current) return;
    if (voiceNote.status === 'recording') {
      const captured = recorder.current.stop();
      if (!captured.ok) {
        setJobHint(captured.detail);
        return;
      }
      const words = text.trim();
      toss.current.submit({ kind: 'ramble', from: 'iphone-voice-note', words, body: captured.base64 });
      if (words) setText('');
      return;
    }
    await recorder.current.start();
  };

  const renderItem = ({ item }: { item: ThreadItem }) => {
    const his = item.who === 'his';
    const jobBadgeColor = item.jobStatus === 'done' ? c.okInk : item.jobStatus === 'failed' ? c.badInk : c.signalInk;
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
            {his ? 'You' : 'Her'}{item.jobStatus ? ` · ${item.jobStatus}` : ''}
          </Text>
          <Text testID={`thread.time.${item.id}`} style={[styles.meta, { color: his ? c.onHis : c.sub }]}>
            {formatStamp(item.at)}
          </Text>
        </View>
        <Text style={[styles.body, { color: his ? c.onHis : c.onHer }]}>{item.text}</Text>
        {item.origin === 'job' && item.jobStatus && (
          <Text style={[styles.meta, { color: jobBadgeColor }]}>
            {item.jobId ? `Job ${item.jobId}` : 'Job'} · {item.jobStatus}
          </Text>
        )}
      </View>
    );
  };

  const wayBackNote = thread.wayBack.detail || wayBackHint;
  const jobBanner = pickJobBanner(jobs);
  const retryableJob = jobBanner.retryable;
  const canToss = canShow('toss', thread);
  const micOff = view.note === N9;
  const activeJobNote = voiceNote.detail || jobHint || jobBanner.note;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: c.page }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.root}>
      <View style={page} testID="app.root">
      <GlassSurface role="bar" theme={theme} colors={c} mode={mode} style={styles.topBar}>
        <View style={styles.row}>
          <View style={styles.statusGroup}>
            <View style={[styles.statusDot, { backgroundColor: door && view.line === 'open' ? c.ok : c.bad }]} />
            <Text style={ink} testID="thread.status.text">{door ? (view.line === 'open' ? 'connected' : 'not connected') : !ready ? 'starting' : lost ? `The phone did not give her address back (${lost})` : 'not set up'}</Text>
          </View>
          <View style={styles.actions}>
            {door && canShow('way-back', thread) && (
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
            <MotionButton testID="settings.open" theme={theme} reduceMotion={reduceMotion} style={btn} onPress={openSettings}>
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
              onPress={() => (setup ? openSettings() : talkGate.current?.pressTalk())}
            >
              <Text style={{ color: view.state === 'listening' ? c.onAccent : c.ink }}>
                {view.state === 'listening' ? 'Done' : 'Talk'}
              </Text>
            </MotionButton>
            <MotionButton testID="voice.end" theme={theme} reduceMotion={reduceMotion} style={btn} disabled={setup} onPress={() => talkGate.current?.pressEnd()}>
              <Text style={setup ? sub : ink}>End</Text>
            </MotionButton>
          </View>
        </View>
        <Text style={[styles.small, sub]} testID="thread.note">{view.note}</Text>
        {micOff && (
          <MotionButton testID="mic.settings" theme={theme} reduceMotion={reduceMotion} style={btn} onPress={() => void Linking.openSettings()}>
            <Text style={ink}>Open the iPhone's Settings</Text>
          </MotionButton>
        )}
        <Text style={[styles.small, ink]} testID="voice.said" numberOfLines={3}>{view.his}</Text>
        <Text style={[styles.small, ink]} testID="voice.words" numberOfLines={6}>{view.her.join(' ')}</Text>
      </GlassSurface>

      <ApprovalCard
        approval={approval}
        theme={theme}
        colors={c}
        mode={mode}
        reduceMotion={reduceMotion}
        onApprove={(id, how) => { approvalCtrl.current?.approve(id, how); }}
        onDecline={(id) => { approvalCtrl.current?.decline(id); }}
        onDismissOutcome={() => { approvalCtrl.current?.clearOutcome(); }}
      />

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
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        onContentSizeChange={goToEnd}
        onLayout={() => { if (atEnd.current) listRef.current?.scrollToEnd({ animated: false }); }}
        onScrollBeginDrag={() => { toEnd.current = false; }}
        scrollEventThrottle={50}
        onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
          atEnd.current = contentOffset.y + layoutMeasurement.height > contentSize.height - 60;
        }}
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
        ListEmptyComponent={setup ? (
          <View style={styles.setup}>
            <Text style={[styles.body, ink]} testID="thread.empty">To start, put her address and her key into Settings. You do this once.</Text>
            <MotionButton testID="setup.open" theme={theme} reduceMotion={reduceMotion} style={[styles.button, styles.saveBtn, { backgroundColor: c.accent, borderColor: c.accent }]} onPress={openSettings}>
              <Text style={{ color: c.onAccent }}>Open Settings</Text>
            </MotionButton>
          </View>
        ) : <Text style={[styles.empty, sub]} testID="thread.empty">Talk or type. Both stay in one thread.</Text>}
      />

      {activeJobNote !== '' && (
        <GlassSurface role="notif" theme={theme} colors={c} mode={mode} style={styles.jobBanner}>
          <Text testID="job.status" style={[styles.small, { color: jobBanner.isError ? c.badInk : c.signalInk, flex: 1 }]}>
            {activeJobNote}
          </Text>
          {retryableJob && (
            <MotionButton
              testID="job.retry"
              theme={theme}
              reduceMotion={reduceMotion}
              style={[styles.smallBtn, { backgroundColor: c.accent, borderColor: c.accent }]}
              onPress={() => { toss.current?.retry(retryableJob.key); }}
            >
              <Text style={[styles.meta, { color: c.onAccent }]}>Retry</Text>
            </MotionButton>
          )}
        </GlassSurface>
      )}

      <GlassSurface role="bar" theme={theme} colors={c} mode={mode} style={styles.composer}>
        {canToss && <View style={styles.jobRow}>
          <MotionButton
            testID="job.screenshot"
            theme={theme}
            reduceMotion={reduceMotion}
            style={[styles.smallBtn, { borderColor: c.line, backgroundColor: c.soft }]}
            onPress={() => void pickScreenshot()}
          >
            <Text style={[styles.small, ink]}>Screenshot</Text>
          </MotionButton>
          <MotionButton
            testID="job.voicenote"
            theme={theme}
            reduceMotion={reduceMotion}
            style={[
              styles.smallBtn,
              voiceNote.status === 'recording'
                ? { borderColor: c.signal, backgroundColor: c.signalSoft }
                : { borderColor: c.line, backgroundColor: c.soft },
            ]}
            onPress={() => void toggleVoiceNote()}
          >
            <Text style={[styles.small, { color: voiceNote.status === 'recording' ? c.signalInk : c.ink }]}>
              {voiceNote.status === 'recording' ? `Send note (${Math.ceil(voiceNote.durationMs / 1000)}s)` : 'Voice note'}
            </Text>
          </MotionButton>
          {voiceNote.status === 'recording' && (
            <MotionButton
              testID="job.voicenote.cancel"
              theme={theme}
              reduceMotion={reduceMotion}
              style={[styles.smallBtn, { borderColor: c.line, backgroundColor: c.surface }]}
              onPress={() => recorder.current?.cancel()}
            >
              <Text style={[styles.small, { color: c.badInk }]}>Cancel</Text>
            </MotionButton>
          )}
        </View>}
        <View style={styles.row}>
          <TextInput
            testID="composer.field"
            style={[
              styles.field,
              styles.composerField,
              styles.grow,
              ink,
              { borderColor: focusedField ? c.focus : c.line, backgroundColor: c.surface },
            ]}
            value={text}
            onChangeText={setText}
            onFocus={() => setFocusedField(true)}
            onBlur={() => setFocusedField(false)}
            onSubmitEditing={send}
            returnKeyType="send"
            multiline
            submitBehavior="submit"
            keyboardAppearance={mode}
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
          <ScrollView testID="sheet" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive" contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            <View style={styles.row}>
              <Text style={[styles.sheetTitle, ink]}>Settings</Text>
              <MotionButton testID="settings.close" theme={theme} reduceMotion={reduceMotion} style={btn} onPress={() => setForm(null)}>
                <Text style={ink}>Close</Text>
              </MotionButton>
            </View>
            <Text style={[styles.small, sub]}>Copy these three from her PC and paste them here. Hold a field, then tap Paste.</Text>
            <Text style={[styles.small, ink]}>Her address</Text>
            <TextInput testID="settings.address" style={[styles.field, ink, { borderColor: c.line, backgroundColor: c.surface }]} value={form?.address} onChangeText={(address) => form && setForm({ ...form, address })}
              placeholder="https://name.example" placeholderTextColor={c.sub} keyboardAppearance={mode} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <Text style={[styles.small, ink]}>Key, part 1 (Client ID)</Text>
            <TextInput testID="settings.clientId" style={[styles.field, ink, { borderColor: c.line, backgroundColor: c.surface }]} value={form?.clientId} onChangeText={(clientId) => form && setForm({ ...form, clientId })}
              placeholder="ends in .access" placeholderTextColor={c.sub} keyboardAppearance={mode} autoCapitalize="none" autoCorrect={false} />
            <Text style={[styles.small, ink]}>Key, part 2 (Client Secret)</Text>
            <TextInput testID="settings.clientSecret" style={[styles.field, ink, { borderColor: c.line, backgroundColor: c.surface }]} value={form?.clientSecret} onChangeText={(clientSecret) => form && setForm({ ...form, clientSecret })}
              placeholder="long letters and numbers" placeholderTextColor={c.sub} keyboardAppearance={mode} autoCapitalize="none" autoCorrect={false} secureTextEntry />
            {(canShow('push', thread) || door?.push) && <View style={styles.row}>
              <Text style={ink}>Push notifications</Text>
              <Switch
                testID="settings.push"
                value={Boolean(form?.push)}
                trackColor={{ false: c.soft, true: c.accent }}
                thumbColor={c.raised}
                onValueChange={(pushOn) => { if (form) setForm({ ...form, push: pushOn }); }}
              />
            </View>}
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
              onSelect={(id) => chooseLook({ id, mode })}
              onMode={(m) => chooseLook({ id: themeId, mode: m })}
            />
          </ScrollView>
        </GlassSurface>
      </Modal>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    </View>
    </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1, paddingVertical: 8, paddingHorizontal: 14, gap: 8 },
  topBar: { padding: 10, borderRadius: 14, borderWidth: 1 },
  statusGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  jobRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  voiceCard: { padding: 12, borderRadius: 14, borderWidth: 1, gap: 4 },
  voiceLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  banner: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  jobBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  state: { fontSize: 20, fontWeight: '600' },
  small: { fontSize: 13 },
  button: { paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  smallBtn: { paddingVertical: 6, paddingHorizontal: 10, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  saveBtn: { paddingVertical: 11 },
  grow: { flex: 1 },
  field: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12 },
  composerField: { maxHeight: 120, paddingTop: 12, paddingBottom: 12 },
  setup: { padding: 24, gap: 16 },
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
