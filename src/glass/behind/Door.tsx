// Her door: the address and the key that he gave her, and the way back, which works when the rest does not. A sheet over Home, or over the page about her; folded
// away, he stands where he came from.
import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { door, page, press, slide } from '../../look/measures.ts';
import { ABOUT } from '../../look/words.ts';
import type { Renews } from '../../renew/renew.ts';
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

let half = NONE;                                                           // what he typed and has not kept, for as long as the app runs and no door is kept: whoever leaves with one part missing finds the others again. It is written down nowhere

export function Door() {
  const l = useLook(), { her, now } = useHer(), { phone, size } = useGlass(), kept = her.theDoor() ?? NONE;
  const [typed, setTyped] = useState(her.theDoor() ?? half), [said, setSaid] = useState<'kept' | keyof typeof DOOR_WORDS | null>(null), changed = FIELDS.some((f) => typed[f] !== kept[f]);
  // a change touches its own line alone. An iPhone may write into two of them at one go (its password help fills a name and its secret so), and both changes come from one drawn picture: with the rest of that picture the second would empty the first
  const at = useRef(typed), types = (f: (typeof FIELDS)[number], t: string) => { half = at.current = { ...at.current, [f]: t }; setSaid(null); setTyped(half); };
  const keep = async () => { const r = await her.keepDoor(at.current); setSaid(r); if (r === 'kept') { half = NONE; setTyped(at.current = her.theDoor() ?? NONE); } };
  return (
    <Sheet testID="door">
      <T as="inside">{ABOUT.door}</T>
      {now.door === 'unread' ? <View style={{ marginTop: page.quiet }}><Words as="quiet" text={ABOUT.notRead} max={size.words} left still /></View> : null}
      {FIELDS.map((f) => (
        <View key={f} style={{ marginTop: door.between, borderBottomWidth: 1, borderColor: l.c.line }}>
          <T as="caption">{ABOUT.fields[f]}</T>
          {/* the second part alone is hidden. Two hidden fields, one under the other, are "a new password, and once more" to an iPhone: its password help comes up in place of the keyboard and writes into both */}
          <TextInput testID={`settings.${f}`} accessibilityLabel={ABOUT.fields[f]} value={typed[f]} onChangeText={(t) => types(f, t)} secureTextEntry={f === 'clientSecret'} keyboardType={f === 'address' ? 'url' : 'default'}
            autoCapitalize="none" autoCorrect={false} spellCheck={false} autoComplete="off" selectionColor={l.c.accent} maxFontSizeMultiplier={page.grows} style={[l.text('body'), { height: door.field, padding: 0 }]} />
        </View>
      ))}
      {changed ? <Animated.View style={[{ alignItems: 'flex-start', marginTop: page.buttons }, appear(page.comesMs)]}><Button testID="settings.save" words={ABOUT.save} onPress={() => { void keep(); }} /></Animated.View> : null}
      {said ? <View style={{ marginTop: press.gap + page.quiet }}>{said === 'kept' ? <Result testID="door-kept" says={ABOUT.kept} /> : <Words testID="door-wrong" as="quiet" text={DOOR_WORDS[said]} max={size.words} left still />}</View> : null}
      {/* why he stands here: a line he sent, or a touch on her, may have led him to this page. Under the three and not over them: there it would push "Keep it" under the keyboard */}
      {now.door === 'none' ? <View style={{ marginTop: door.wayBack }}><Words testID="door-why" as="quiet" text={ABOUT.why} max={size.words} left still /></View> : null}
      {now.door === 'kept' ? <WayBack /> : null}
      <T as="caption" testID="settings.build" style={{ marginTop: page.below }}>{ABOUT.build} {phone.build}</T>
      {phone.renews ? <Renewed of={phone.renews} /> : null}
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

// the app's own screens: since when he has these and what is new in them, whether newer ones wait for the next start, and the word that turns all of it off
function Renewed({ of }: { of: Renews }) {
  const { size } = useGlass(), [is, setIs] = useState(of.facts);
  useEffect(() => of.watch(() => setIs(of.facts())), [of]);
  if (!is) return null;
  const when = is.since ? ` ${new Date(is.since).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : '';
  return (
    <View>
      {is.id ? <T as="caption" testID="settings.renewed">{`${ABOUT.renewed}${when}. ${is.says ?? ''}`}</T> : null}
      {is.on && is.next ? <Words testID="settings.renew-next" as="caption" text={ABOUT.renewNext} max={size.words} left still /> : null}
      <View style={{ marginTop: page.quiet }}><Words testID="settings.renews" as="quiet" text={is.on ? ABOUT.renewsOn : ABOUT.renewsOff} max={size.words} left still onHandle={() => of.turn(!is.on)} /></View>
    </View>
  );
}
