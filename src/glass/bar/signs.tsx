// The small signs of the bar, drawn as lines. filled: the copy inside the bubble; `through` is the colour that shows through its openings.
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { PlaceId } from '../../look/places.ts';

type Sign = { size: number; colour: string };
export function PlaceSign({ id, size, colour, filled = false }: Sign & { id: PlaceId; filled?: boolean }) {
  const line = { stroke: colour, strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const, full = filled ? colour : 'none';
  return (
    <Svg width={size} height={size} viewBox="0 0 25 25">
      {id === 'think' ? <><Circle cx={11} cy={13.5} r={7.5} {...line} fill={full} /><Circle cx={20} cy={6.5} r={2.2} {...line} strokeWidth={1.5} fill={full} /><Circle cx={23.2} cy={2.8} r={1.1} fill={colour} /></> : null}
      {id === 'see' ? <Path d={`M2 12.5Q12.5 -5.5 23 12.5Q12.5 30.5 2 12.5Z${filled ? 'M12.5 8.9a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0 -7.2Z' : ''}`} {...line} fill={full} fillRule="evenodd" /> : null}
      {id === 'see' && !filled ? <Circle cx={12.5} cy={12.5} r={3.6} {...line} /> : null}
      {id === 'make' ? <><Path d={`M12.6 6.5H8A4.5 4.5 0 0 0 3.5 11V17A4.5 4.5 0 0 0 8 21.5H14A4.5 4.5 0 0 0 18.5 17V12.4${filled ? 'A6.97 6.97 0 0 1 12.6 6.5Z' : ''}`} {...line} fill={full} />
        <Path d="M19.5 1L20.3 4.7L24 5.5L20.3 6.3L19.5 10L18.7 6.3L15 5.5L18.7 4.7Z" fill={colour} /></> : null}
      {id === 'teach' ? <><Path d="M5.2 3C6.6 4.2 7.4 5.4 7 7C6.4 9.6 4.2 11 4.2 14.4C4.2 18 6.6 21 9.6 21.4H15.4C18.4 21 20.8 18 20.8 14.4C20.8 11 18.6 9.6 18 7C17.6 5.4 18.4 4.2 19.8 3M4.6 7H20.4" {...line} strokeWidth={filled ? 2 : 1.7} />{[[9.9, 21.2], [12.5, 21.4], [15.1, 21.2]].map(([x, y]) => <Line key={x} x1={x} y1={7} x2={x} y2={y} stroke={colour} strokeWidth={1.1} strokeLinecap="round" />)}</> : null}
    </Svg>
  );
}
export const PenSign = ({ size, colour }: Sign) => (
  <Svg width={size} height={size} viewBox="0 0 28 28">
    <Line x1={11.4} y1={16.6} x2={19} y2={9} stroke={colour} strokeWidth={4} strokeLinecap="round" /><Path d="M9.1 16.1L11.9 18.9L7.4 20.6Z" fill={colour} stroke={colour} strokeWidth={0.8} strokeLinejoin="round" />
    <Line x1={14} y1={22.5} x2={22} y2={22.5} stroke={colour} strokeWidth={1.7} strokeLinecap="round" />
  </Svg>
);
// her mark: the constellation of her name as it stands in the sky, on a box of 28
const STARS = [[22, 3], [16, 7], [9, 10], [12, 22], [5, 25]] as const, LINES = [[0, 1], [1, 2], [2, 4], [4, 3], [3, 1]] as const;
export const Mark = ({ size, colour }: Sign) => (
  <Svg width={size} height={size} viewBox="0 0 28 28">
    {LINES.map(([a, b]) => <Line key={`${a}${b}`} x1={STARS[a][0]} y1={STARS[a][1]} x2={STARS[b][0]} y2={STARS[b][1]} stroke={colour} strokeWidth={0.75} opacity={0.45} />)}
    {STARS.map(([x, y], i) => <Circle key={x} cx={x} cy={y} r={i ? 1.5 : 2.5} fill={colour} />)}
  </Svg>
);
export const EarSign = ({ size, colour, shut }: Sign & { shut: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 22 22">
    <Rect x={8} y={2.6} width={6} height={10.4} rx={3} stroke={colour} strokeWidth={1.6} fill="none" /><Path d="M4.8 10.6A6.2 6.2 0 0 0 17.2 10.6M11 16.8V19.6" stroke={colour} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    {shut ? <Line x1={3.4} y1={3.4} x2={18.6} y2={18.6} stroke={colour} strokeWidth={1.8} strokeLinecap="round" /> : null}
  </Svg>
);
export const EndSign = ({ size, colour }: Sign) => <Svg width={size} height={size} viewBox="0 0 22 22"><Rect x={4} y={4} width={14} height={14} rx={3.6} fill={colour} /></Svg>;
