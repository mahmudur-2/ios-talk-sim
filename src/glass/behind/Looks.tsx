// How I look: her eight lights, each alive in its own look on that look's own ground, and beside the name of the chosen one the words for
// light and dark. One touch turns the whole app.
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { BODIES } from '../../look/bodies.ts';
import { DRESS } from '../../look/dress.ts';
import { light, looks, sheet } from '../../look/measures.ts';
import { THEME_IDS, THEMES } from '../../look/themes.ts';
import type { ThemeId } from '../../look/themes.ts';
import { ABOUT } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { Light } from '../light/Light.tsx';
import type { HerVoice } from '../loud.ts';
import { Press, T, useLook } from '../look.tsx';

function Face({ id }: { id: ThemeId }) {
  const l = useLook(), { body, fill } = DRESS[id], rest = useSharedValue(0), quiet = useSharedValue(0), voice = useSharedValue<HerVoice>(null), seat = useSharedValue(1);
  return (
    <View style={{ width: looks.face, height: looks.face, borderRadius: looks.face / 2, overflow: 'hidden', backgroundColor: THEMES[id].color[l.mode].page }}>
      {fill[l.mode] ? <View style={[StyleSheet.absoluteFill, { backgroundImage: fill[l.mode] } as ViewStyle]} /> : null}
      <View style={{ position: 'absolute', left: (looks.face - light.stage) / 2, top: (looks.face - light.stage) / 2, transform: [{ scale: (looks.fills * looks.face) / BODIES[body].seat }] }}>
        <Light body={body} mode={l.mode} state={rest} his={quiet} voice={voice} seat={seat} still={l.still} />
      </View>
    </View>
  );
}

export function Looks() {
  const l = useLook(), { size } = useGlass(), apart = Math.min(looks.apart, (size.width - 2 * sheet.side - looks.face) / (THEME_IDS.length - 1)), out = looks.off + looks.ring;
  return (
    <View>
      <View style={{ flexDirection: 'row', marginHorizontal: (looks.face - apart) / 2 }}>
        {THEME_IDS.map((id) => (
          <Press key={id} label={THEMES[id].name} testID={`look-${id}`} onPress={() => l.choose({ id, mode: l.mode })} style={{ width: apart, height: looks.apart, alignItems: 'center', justifyContent: 'center' }}>
            {id === l.id ? <View style={{ position: 'absolute', left: (apart - looks.face) / 2 - out, top: (looks.apart - looks.face) / 2 - out, width: looks.face + 2 * out, height: looks.face + 2 * out, borderRadius: looks.face, borderWidth: looks.ring, borderColor: l.c.ink }} /> : null}
            <Face id={id} />
          </Press>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: looks.words, marginTop: looks.under - (looks.apart - looks.face) / 2 }}>
        <T as="caption" style={{ flex: 1 }}>{THEMES[l.id].name}</T>
        {(['light', 'dark'] as const).map((m) => <Press key={m} label={ABOUT.modes[m]} testID={`mode-${m}`} small onPress={() => l.choose({ id: l.id, mode: m })}><T as="choice" colour={m === l.mode ? 'ink' : 'sub'}>{ABOUT.modes[m]}</T></Press>)}
      </View>
    </View>
  );
}
