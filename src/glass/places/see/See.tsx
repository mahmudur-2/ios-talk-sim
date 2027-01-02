// See: he shows her what lies in front of him. Three ways in (his newest screenshot, the camera, his photos) and a file; under them his sights, the newest
// first. What he shows her becomes a thing, and it opens. A way that this phone or her side does not have is not drawn.
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';
import type { Thing } from '../../../contract/things.ts';
import { holds, list, page, shows, think } from '../../../look/measures.ts';
import { FIRST_LINES, SEE } from '../../../look/words.ts';
import type { Given, NotGiven } from '../../../phone/port.ts';
import { useGlass, useHer } from '../../here.ts';
import { Press, T, useLook } from '../../look.tsx';
import { Picture } from '../../Picture.tsx';
import { Words } from '../../Words.tsx';
import { Page } from '../Page.tsx';
import { Sign } from './signs.tsx';

export function See() {
  const { now } = useHer(), [first] = FIRST_LINES.see, sights = now.holds.things.filter((x) => x.lives === 'see' && x.shelf);
  return (
    <Page id="see" first={first}>
      <View style={{ marginTop: shows.row - page.below }}><Ways /></View>
      {sights.length ? <View style={{ marginTop: page.below }}>{sights.map((x, i) => <Shelved key={x.id} thing={x} first={!i} />)}</View> : null}
    </Page>
  );
}

const never = () => () => {};
function Ways() {
  const { her } = useHer(), { phone, open, size } = useGlass(), { shots, pick } = phone, shot = useSyncExternalStore(shots?.watch ?? never, () => (shots ? shots.now() : 'no'));
  if (!her.show || !pick) return null;
  const shown = async (given: Given | NotGiven | null) => { const id = given && 'id' in given && await her.show!(given); if (id) open(id); }, from = (way: 'photo' | 'camera' | 'file') => { void pick(way).then(shown); };
  const wide = Math.min(shows.tile[0], Math.floor((size.width - 2 * page.side - 2 * shows.gap) / 3)), newest = shot && shot !== 'no' ? shot : null;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: shows.gap }}>
        <Way id="shot" wide={wide} words={shot === 'no' ? SEE.shots : SEE.newest} when={newest?.when} looks={newest?.looks} onPress={() => { if (newest) void shown({ id: newest.id, name: SEE.newest, looks: newest.looks }); else if (shot === 'no') from('photo'); else void shots?.ask(); }} />
        <Way id="camera" wide={wide} words={SEE.camera} onPress={() => from('camera')} />
        <Way id="photos" wide={wide} words={SEE.photos} onPress={() => from('photo')} />
      </View>
      <View style={{ marginTop: shows.row }}><Words as="quiet" text={FIRST_LINES.see[1]} max={page.place} left still onHandle={() => from('file')} testID="see-file" /></View>
    </>
  );
}

// one way in: the picture itself, or a sign on a soft ground, and what it is under it
function Way({ id, wide, words, when, looks, onPress }: { id: 'shot' | 'camera' | 'photos'; wide: number; words: string; when?: string; looks?: string; onPress: () => void }) {
  const { c, shape } = useLook(), high = Math.round((wide * shows.tile[1]) / shows.tile[0]);
  return (
    <Press testID={`see-${id}`} label={when ? `${words}, ${when}` : words} onPress={onPress} style={{ width: wide }}>
      {looks ? <Picture name={looks} width={wide} height={high} corners={shape.block} />
        : <View style={{ height: high, borderRadius: shape.block, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Sign id={id} size={shows.sign} colour={c.sub} /></View>}
      <View style={{ marginTop: shows.caption }}><Words as="caption" text={words} max={wide} left still />{when ? <T as="caption">{when}</T> : null}</View>
    </Press>
  );
}

function Shelved({ thing: x, first }: { thing: Thing; first: boolean }) {
  const { c } = useLook(), { open, size } = useGlass(), beside = x.picture ? holds.picture + holds.pictureGap : 0;
  return (
    <View style={first ? null : { borderTopWidth: 1, borderColor: c.line }}>
      <Press label={`${x.called ?? x.title}. ${x.shelf}`} testID={`shelf-${x.id}`} onPress={() => open(x.id)} style={{ paddingTop: first ? 0 : list.shelf, paddingBottom: list.shelf, flexDirection: 'row', alignItems: 'center', gap: holds.pictureGap }}>
        {x.picture ? <Picture name={x.picture} width={holds.picture} height={holds.picture} /> : null}
        <View><Words as="older" text={x.called ?? x.title} max={size.words - beside} left still /><T as="quiet" style={{ marginTop: think.says }}>{x.shelf}</T></View>
      </Press>
    </View>
  );
}
