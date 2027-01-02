// Make: he says or writes what should exist. Under it stands what her hands are on and what waits for his yes, then the pages she made, each as the picture of itself, two beside each other, and then what else she did.
import { StyleSheet, View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { gives, list, page, work } from '../../look/measures.ts';
import { FIRST_LINES, HOLDS } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Dim } from '../kinds/Foot.tsx';
import { Press, T, useLook } from '../look.tsx';
import { Picture } from '../Picture.tsx';
import { Words } from '../Words.tsx';
import { List } from './List.tsx';
import { Page } from './Page.tsx';
import { Alive, Filled, Job } from './Row.tsx';
import { Ideas, Ways } from './Starts.tsx';
import { madeOf, whenOf } from './work.ts';

export function Make() {
  const { size } = useGlass(), { now } = useHer(), [first, second] = FIRST_LINES.make, { alive, pages, rest } = madeOf(now.holds.things), half = Math.floor((size.width - 2 * page.side - work.apart) / 2);
  return (
    <Page id="make" first={first} second={second}>
      <Ways id="make" />
      <Filled some={alive.length + pages.length + rest.length > 0} none={<Ideas id="make" />}>
        {alive.length ? <List first>{alive.map((x) => <Job key={x.id} thing={x} />)}</List> : null}
        {pages.length ? <View style={[styles.pages, alive.length ? styles.follows : null]}>{pages.map((x) => <Made key={x.id} thing={x} wide={half} />)}</View> : null}
        {rest.length ? <List first={!alive.length && !pages.length}>{rest.map((x) => <Job key={x.id} thing={x} />)}</List> : null}
      </Filled>
    </Page>
  );
}

// a page of hers: its picture, and of a long page the upper part, cut with an edge. A touch opens it, and there the page itself
function Made({ thing: x, wide }: { thing: ThingOf<'made'>; wide: number }) {
  const { open } = useGlass(), { c, shape } = useLook(), { picture, high } = x.body.sight, whole = Math.round(wide * high), corners = Math.min(shape.block, gives.corners), waits = x.stands === 'yes', when = waits ? HOLDS.waits : whenOf(x), left = waits ? work.point + work.pointGap : 0;
  return (
    <Dim on={x.touch === 'sent'}>
      <Press testID={`work-${x.id}`} label={`${x.title}. ${when}`} onPress={() => open(x.id)} style={{ width: wide }}>
        <View><Picture name={picture} width={wide} height={Math.min(whole, Math.round(wide * work.tall))} whole={whole} corners={corners} /><View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: corners, borderWidth: 1, borderColor: c.line }]} /></View>
        <View style={styles.name}>{waits ? <View style={{ width: left }}><Alive thing={x} /></View> : null}<Words as="more" colour="ink" text={x.title} free max={wide - left} left still /></View>
        {when ? <T as="caption" style={styles.when}>{when}</T> : null}
      </Press>
    </Dim>
  );
}
const styles = StyleSheet.create({
  pages: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: work.apart, rowGap: work.rows }, follows: { marginTop: list.head - list.pad },
  name: { flexDirection: 'row', alignItems: 'center', marginTop: work.under }, when: { marginTop: work.when },
});
