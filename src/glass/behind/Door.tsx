// Her door: the address and the key that he gave her, and the way back, which works when the rest does not. A sheet over the page about her;
// folded away, that page stands there again.
import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { door, page, press, slide } from '../../look/measures.ts';
import { ABOUT } from '../../look/words.ts';
import { DOOR_WORDS } from '../her.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, T, useLook } from '../look.tsx';
import { appear } from '../move.ts';
import { Sheet } from '../Sheet.tsx';
import { Words } from '../Words.tsx';
import { Result } from '../Result.tsx';
import { Slide } from '../Slide.tsx';

const FIELDS = ['address', 'clientId', 'clientSecret'] as const, NONE = { address: '', clientId: '', clientSecret: '' };
const FAILED = { none: ABOUT.wayBackNone, refused: ABOUT.wayBackRefused, away: ABOUT.wayBackAway };

export function Door() {
  const l = useLook(), { her, now } = useHer(), { phone, size } = useGlass(), kept = her.theDoor() ?? NONE;
  const [typed, setTyped] = useState(kept), [said, setSaid] = useState<'kept' | keyof typeof DOOR_WORDS | null>(null), changed = FIELDS.some((f) => typed[f] !== kept[f]);
  const keep = async () => { const r = await her.keepDoor(typed); setSaid(r); if (r === 'kept') setTyped(her.theDoor() ?? NONE); };
  return (
    <Sheet testID="door">
      <T as="inside">{ABOUT.door}</T>
      {now.door === 'unread' ? <View style={{ marginTop: page.quiet }}><Words as="quiet" text={ABOUT.notRead} max={size.words} left still /></View> : null}
      {FIELDS.map((f) => (
        <View key={f} style={{ marginTop: door.between, borderBottomWidth: 1, borderColor: l.c.line }}>
          <T as="caption">{ABOUT.fields[f]}</T>
          <TextInput testID={`settings.${f}`} accessibilityLabel={ABOUT.fields[f]} value={typed[f]} onChangeText={(t) => { setSaid(null); setTyped({ ...typed, [f]: t }); }} secureTextEntry={f !== 'address'} keyboardType={f === 'address' ? 'url' : 'default'}
            autoCapitalize="none" autoCorrect={false} spellCheck={false} autoComplete="off" selectionColor={l.c.accent} maxFontSizeMultiplier={page.grows} style={[l.text('body'), { height: door.field, padding: 0 }]} />
        </View>
      ))}
      {changed ? <Animated.View style={[{ alignItems: 'flex-start', marginTop: page.buttons }, appear(page.comesMs)]}><Button testID="settings.save" words={ABOUT.save} onPress={() => { void keep(); }} /></Animated.View> : null}
      {said ? <View style={{ marginTop: press.gap + page.quiet }}>{said === 'kept' ? <Result testID="door-kept" says={ABOUT.kept} /> : <Words testID="door-wrong" as="quiet" text={DOOR_WORDS[said]} max={size.words} left still />}</View> : null}
      {now.door === 'kept' ? <WayBack /> : null}
      <T as="caption" testID="settings.build" style={{ marginTop: page.below }}>{ABOUT.build} {phone.build}</T>
    </Sheet>
  );
}

function WayBack() {
  const { her, now } = useHer(), { size } = useGlass(), is = now.wayBack, [open, setOpen] = useState(is !== ''), [holds, setHolds] = useState(false), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const taken = () => { setHolds(true); wait.current = setTimeout(() => setHolds(false), slide.holdMs); her.wayBack(); }, done = holds || is === 'sending';
  return (
    <View style={{ marginTop: door.wayBack }}>
      <Words testID="wayback.open" as="quiet" text={`[${ABOUT.wayBack}]`} max={size.words} left still onHandle={() => setOpen(!open)} />
      {open ? (
        <Animated.View style={[{ marginTop: page.gap }, appear(page.comesMs)]}>
          <Words as="older" text={ABOUT.wayBackSays} max={size.words} left still />
          <View style={{ marginTop: page.buttons, minHeight: slide.height }}>
            {is === 'sent' && !done ? <Result testID="wayback.status" says={ABOUT.wayBackSent} /> : <Slide testID="wayback.slide" words={ABOUT.wayBackSlide} done={done} onEnd={taken} />}
          </View>
          {!done && (is === 'none' || is === 'refused' || is === 'away') ? <View style={{ marginTop: page.gap }}><Words testID="wayback.status" as="quiet" text={FAILED[is]} max={size.words} left still /></View> : null}
        </Animated.View>
      ) : null}
    </View>
  );
}
