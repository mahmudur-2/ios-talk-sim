import type { ComponentProps } from 'react';
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { heard, sheet } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { Words } from '../Words.tsx';

// her words for it; where she has none yet, how it stands, unless that is its title already
export function Plain({ thing: { body, line, title, result } }: { thing: ThingOf<'plain'> }) {
  const { size } = useGlass(), says = body.text || (result || line === title ? '' : line);
  return says ? <Paragraphs as="inside" text={says} max={size.width - 2 * sheet.side} /> : null;
}
// words of hers that may be more than one paragraph: each stands by itself
export const Paragraphs = ({ text, ...rest }: ComponentProps<typeof Words>) => text.split(/\s*\n\s*/).map((p, i) => <View key={i} style={i ? { marginTop: heard.paragraph } : null}><Words {...rest} text={p} left still /></View>);
