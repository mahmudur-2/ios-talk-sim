import { FIRST_LINES } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { Page } from './Page.tsx';

export function Make() {
  const { talk } = useGlass(), [first, second] = FIRST_LINES.make;
  return <Page id="make" first={first} second={second} onFirst={() => talk()} onSecond={() => talk()} />;
}
