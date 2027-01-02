// The signs of the ways into See, and of one that is on its way or goes once more, drawn as lines like those of the bar, on a box of 28.
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { shows } from '../../../look/measures.ts';

export function Sign({ id, size, colour }: { id: 'shot' | 'camera' | 'photos' | 'file' | 'goes' | 'again'; size: number; colour: string }) {
  const line = { stroke: colour, strokeWidth: shows.line, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      {id === 'camera' ? <><Path d="M6.5 8.5H9.4L11.2 5.8H16.8L18.6 8.5H21.5A3.5 3.5 0 0 1 25 12V19.5A3.5 3.5 0 0 1 21.5 23H6.5A3.5 3.5 0 0 1 3 19.5V12A3.5 3.5 0 0 1 6.5 8.5Z" {...line} /><Circle cx={14} cy={15.4} r={4.3} {...line} /></> : null}
      {id === 'photos' ? <><Rect x={3.5} y={5} width={21} height={18} rx={3.5} {...line} /><Path d="M4 19.2L10 13.4L15.4 18.6L18.2 16L24 21" {...line} /><Circle cx={18.6} cy={10.6} r={1.7} {...line} /></> : null}
      {id === 'shot' ? <><Rect x={8} y={3.5} width={12} height={21} rx={3} {...line} /><Path d="M12.4 21.4H15.6" {...line} /></> : null}
      {id === 'file' ? <Path d="M16.5 3.5H9.5A3 3 0 0 0 6.5 6.5V21.5A3 3 0 0 0 9.5 24.5H18.5A3 3 0 0 0 21.5 21.5V8.5L16.5 3.5ZM16.5 3.5V8.5H21.5M10.5 14H17.5M10.5 18H15.5" {...line} /> : null}
      {id === 'goes' ? <Path d="M14 5.5A8.5 8.5 0 1 1 5.5 14" {...line} /> : null}
      {id === 'again' ? <Path d="M19.3 8.7A7.5 7.5 0 1 0 21.5 14M19.8 4.6V9.2H15.2" {...line} /> : null}
    </Svg>
  );
}
