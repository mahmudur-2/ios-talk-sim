// When the knob of a slide is home. At its end is his yes and anywhere else is no, so it never rests between the two: as it enters the last of its way it
// goes to the end by itself, and only pulled back further than that it comes out again, so that a thumb that trembles there changes nothing. Pure, so a
// test can run it.
import { slide } from '../look/measures.ts';

// way: so far his finger has taken it, of far; was: it is home already
export const isHome = (way: number, far: number, was: boolean) => {
  'worklet';
  return way > far - (was ? slide.out : slide.near);
};
