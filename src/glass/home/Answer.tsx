// A long answer of hers, whole: a sheet, from the handle "the whole answer". One sign at its top right copies all of it.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { press, talked } from '../../look/measures.ts';
import { TALKED } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Press, T, useLook } from '../look.tsx';
import { Sheet } from '../Sheet.tsx';
import { kept } from './days.ts';

export function Answer() {
  const { now } = useHer(), { phone, whole: given } = useGlass(), { c } = useLook(), [copied, setCopied] = useState(false), whole = useRef(given);
  const says = now.her.join(' ') || (given ? '' : now.earlier.lines.filter((x) => x.who === 'her').at(-1)?.text ?? '');
  if (says.startsWith(whole.current)) whole.current = says;                // it may still grow; a new answer does not take its place while he reads
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), talked.copiedMs); return () => clearTimeout(t); }, [copied]);
  return (
    <Sheet testID="answer" head={
      <View style={styles.head}>{copied ? <T as="caption">{TALKED.copied}</T> : (
        <Press testID="answer.copy" label={TALKED.copy} onPress={() => { phone.copy(whole.current); setCopied(true); }} box={styles.at} style={styles.sign}>
          <Svg width={talked.sign} height={talked.sign} viewBox="0 0 20 20"><Rect x={7} y={7} width={10.5} height={10.5} rx={2.6} stroke={c.sub} strokeWidth={1.7} fill="none" /><Path d="M4.4 13H4.3A1.8 1.8 0 0 1 2.5 11.2V4.3A1.8 1.8 0 0 1 4.3 2.5H11.2A1.8 1.8 0 0 1 13 4.3V4.4" stroke={c.sub} strokeWidth={1.7} strokeLinecap="round" fill="none" /></Svg>
        </Press>
      )}</View>
    }><T testID="answer.text" as="inside">{kept(whole.current)}</T></Sheet>
  );
}
const styles = StyleSheet.create({
  head: { height: 44, alignItems: 'flex-end', justifyContent: 'center' }, at: { marginRight: -press.slop },
  sign: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
