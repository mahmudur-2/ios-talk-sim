// A pick: the title is what she picked. Under it the facts, her reason, a worry where she has one, and one line with what she did not pick; the one
// he touches there trades places with the title, and stays (Open.tsx lets the old words fade while the new ones arrive).
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { sheet, thing } from '../../look/measures.ts';
import { useGlass, useHer } from '../here.ts';
import { Words } from '../Words.tsx';

export function Pick({ thing: { id, body } }: { thing: ThingOf<'pick'> }) {
  const { her } = useHer(), { open, phone, size } = useGlass(), wide = size.width - 2 * sheet.side, { facts, sees, reason, worry, or } = body;
  return (
    <View>
      {facts ? <View style={{ marginTop: thing.facts - thing.body, marginBottom: thing.reason }}><Words testID="pick-facts" as="caption" text={facts} max={wide} left still onHandle={sees ? () => (phone.page ?? open)(sees) : undefined} /></View> : null}
      <Words as="inside" text={reason} max={wide} left still />
      {worry ? <View style={{ marginTop: thing.worry }}><Words as="quiet" text={worry} max={wide} left still /></View> : null}
      {or ? <View style={{ marginTop: thing.or }}><Words testID="pick-or" as="quiet" text={or} max={wide} left still onHandle={(n) => her.act({ on: id, does: 'choose', with: String(n) })} /></View> : null}
    </View>
  );
}
