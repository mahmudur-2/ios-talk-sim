// Teach: what she can do, what she can reach, and where she ends; each line opens. As long as her side has no hands and no doors she sends no
// such list, and two headings stand here from the app's own sentences: a line of the first is a way to start, a line of the second is plain.
import { useState } from 'react';
import Animated from 'react-native-reanimated';
import { page } from '../../look/measures.ts';
import { FIRST_LINES, TAUGHT, TEACH } from '../../look/words.ts';
import type { Teach as Taught } from '../../contract/things.ts';
import { silent } from '../her.ts';
import { useGlass, useHer } from '../here.ts';
import { appear } from '../move.ts';
import { Line, List } from './List.tsx';
import { Page } from './Page.tsx';
import { teachOf } from './teach.ts';

export function Teach() {
  const { now } = useHer(), { teach } = now.holds;
  return teach ? <Whole teach={teach} /> : <Today />;
}

function Whole({ teach }: { teach: Taught }) {
  const { open, write } = useGlass(), [first, second] = FIRST_LINES.teach, line = (x: { id: string; says: string; fresh?: true }) => <Line key={x.id} says={x.says} right={x.fresh && TAUGHT.fresh} testID={`teach-${x.id}`} onPress={() => open(x.id)} />;
  return (
    <Page id="teach" first={first} second={second} onSecond={() => write(true, TAUGHT.gives)} third={teach.short?.length ? TAUGHT.short : undefined} onThird={() => open('short')}>
      {teach.can.length ? <List first label={TAUGHT.can}>{teach.can.map(line)}</List> : null}
      {teach.reach.length ? <List first={!teach.can.length} label={TAUGHT.reach}>{teach.reach.map(line)}</List> : null}
      {teach.ends.length ? <List label={TAUGHT.ends}>{teach.ends.map(line)}</List> : null}
    </Page>
  );
}

// everything she can do today she does in a talk: when she does not name the talk, there is none of it. Both lists come as one, once it is known what she can,
// and anew in one fade when home answers later: nothing that he reads is pushed away under his eyes. While home is silent neither of them is known. What he can show her leads to the place where he does it
function Today() {
  const { now } = useHer(), { talk, go } = useGlass(), [first] = FIRST_LINES.teach, { can, ends } = teachOf(now.can), is = can.length ? 'both' : now.unsure.includes('talk') ? 'waits' : 'ends', [was] = useState(is);
  return (
    <Page id="teach" first={first} second={is === 'ends' ? silent(now) : null}>
      {is === 'waits' || silent(now) ? null : <Animated.View key={is} style={is === was ? null : appear(page.comesMs)}>
        {can.length ? <List first label={TEACH.can[0]}>{can.map((x) => <Line key={x.says} says={x.says} testID={`can-${x.by}`} onPress={() => { if (x.by === 'toss') go('see'); else talk(); }} />)}</List> : null}
        <List first={!can.length} label={TEACH.ends[0]}>{ends.map((x) => <Line key={x.says} says={x.says} testID={`ends-${x.until}`} />)}</List>
      </Animated.View>}
    </Page>
  );
}
