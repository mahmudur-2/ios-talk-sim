// What a look has beyond its colours, blur and motion (themes.ts): which body her light has, its letters, the page's fill, the bar's rim and
// shadow. These lists are the truth for what is built; the design page gives the direction and the reasons and is corrected from here.
import type { BodyId, Two } from './bodies.ts';
import { THEMES } from './themes.ts';
import type { ThemeId } from './themes.ts';

export const VERSION = 1;
export const HER_LETTERS = 'Newsreader';                 // every word of hers, in every look, and nothing else
export type Dress = {
  body: BodyId;
  letters: string;                                       // everything that is not hers
  fill: Two<string | null>;                              // over the page's colour
  rim: Two<string>;                                      // the edge of the bar and of a sheet
  edge: Two<string | null>;                              // the same edge where light falls on it from above; null: like the rest
  shadow: Two<string | null>;                            // the bar's
  points: Two<readonly [string, string, string, string, string]>;   // the tints of what she holds
  live: Two<string>;                                     // the newest word while she speaks ...
  ahead: Two<number>;                                    // ... and how much of a word shows before it has fully arrived (1: nothing is dimmed)
};
// a look with one accent keeps it: the colour of its light, five times
const one = (id: ThemeId): Dress['points'] => { const five = (c: string) => [c, c, c, c, c] as const, { dark, light } = THEMES[id].color; return { dark: five(dark.light), light: five(light.light) }; };
export const DRESS: Record<ThemeId, Dress> = {
  nightblue: {
    body: 'orb', letters: 'Manrope',
    fill: {
      dark: 'radial-gradient(120% 60% at 50% -10%, rgba(59,156,255,.09), rgba(59,156,255,0) 60%), radial-gradient(90% 50% at 100% 110%, rgba(128,112,255,.07), rgba(128,112,255,0) 60%)',
      light: 'radial-gradient(120% 60% at 50% -10%, rgba(59,156,255,.14), rgba(59,156,255,0) 60%), radial-gradient(90% 50% at 100% 110%, rgba(128,112,255,.08), rgba(128,112,255,0) 60%)',
    },
    rim: { dark: 'rgba(255,255,255,.10)', light: 'rgba(20,40,80,.08)' },
    edge: { dark: 'rgba(255,255,255,.12)', light: 'rgba(255,255,255,.9)' },
    shadow: { dark: '0 24px 48px -12px rgba(0,0,0,.7), 0 4px 12px -4px rgba(0,0,0,.5)', light: '0 18px 40px -12px rgba(16,32,64,.22), 0 4px 12px -4px rgba(16,32,64,.10)' },
    points: { dark: ['#6cb4ff', '#9c8cff', '#64d2ff', '#c9b8ff', '#a8d3ff'], light: ['#0071e3', '#6a5ae0', '#0a9bd6', '#8f7ae8', '#3b9cff'] },
    live: { dark: '#9fd0ff', light: '#005db9' }, ahead: { dark: 0.55, light: 0.66 },
  },
  peach: {
    body: 'ember', letters: 'Manrope',
    fill: {
      dark: 'radial-gradient(120% 60% at 50% -10%, rgba(255,183,140,.07), rgba(255,183,140,0) 60%), radial-gradient(90% 50% at 100% 110%, rgba(120,140,255,.06), rgba(120,140,255,0) 60%)',
      light: 'radial-gradient(120% 60% at 50% -10%, rgba(255,183,140,.22), rgba(255,183,140,0) 60%), radial-gradient(90% 50% at 100% 110%, rgba(120,140,255,.08), rgba(120,140,255,0) 60%)',
    },
    rim: { dark: 'rgba(255,255,255,.10)', light: 'rgba(60,40,20,.08)' },
    edge: { dark: 'rgba(255,255,255,.12)', light: 'rgba(255,255,255,.9)' },
    shadow: { dark: '0 24px 48px -12px rgba(0,0,0,.7), 0 4px 12px -4px rgba(0,0,0,.5)', light: '0 18px 40px -12px rgba(60,40,20,.22), 0 4px 12px -4px rgba(60,40,20,.10)' },
    points: { dark: ['#ffb78c', '#ffe6a6', '#ff9d7a', '#b9a9ff', '#ffd0b0'], light: ['#d9682f', '#c98a1a', '#c4502a', '#6f62d8', '#e08a55'] },
    live: { dark: '#ffe6a6', light: '#9e4118' }, ahead: { dark: 0.55, light: 0.66 },
  },
  clean: {
    body: 'dial', letters: 'Inter', fill: { dark: null, light: null }, rim: { dark: '#2e2e34', light: '#e4e4e9' }, edge: { dark: null, light: null },
    shadow: { dark: '0 1px 2px rgba(0,0,0,.3)', light: '0 1px 2px rgba(0,0,0,.04)' }, points: one('clean'),
    live: { dark: '#3b9cff', light: '#0062c4' }, ahead: { dark: 1, light: 1 },
  },
  bluehour: {
    body: 'ice', letters: 'Manrope',
    fill: { dark: 'linear-gradient(180deg, #111a40 0%, #0b1130 30%, #070a17 64%, #05060d 100%)', light: 'linear-gradient(180deg, #e3e9fa 0%, #edf0f9 34%, #f4f5fa 72%, #f7f5f5 100%)' },
    rim: { dark: 'rgba(160,205,255,.11)', light: 'rgba(120,160,240,.18)' },
    edge: { dark: 'rgba(160,205,255,.46)', light: 'rgba(255,255,255,1)' },
    shadow: { dark: '0 1px 1px rgba(0,0,0,.35), 0 8px 16px -6px rgba(0,0,0,.45), 0 28px 56px -16px rgba(0,0,0,.75)', light: '0 1px 2px rgba(20,30,70,.06), 0 10px 20px -8px rgba(20,30,70,.12), 0 28px 56px -18px rgba(20,30,70,.22)' },
    points: { dark: ['#8cc6ff', '#b3a4ff', '#64d2ff', '#ffb59a', '#dbe9ff'], light: ['#0071e3', '#6a5ae0', '#0a9bd6', '#d9682f', '#3b9cff'] },
    live: { dark: '#ffffff', light: '#0057c4' }, ahead: { dark: 0.7, light: 0.64 },
  },
  zinc: { body: 'lamps', letters: 'Geist', fill: { dark: null, light: null }, rim: { dark: '#27272a', light: '#e4e4e7' }, edge: { dark: null, light: null }, shadow: { dark: null, light: null }, points: one('zinc'),
    live: { dark: '#5ad1f5', light: '#0e7490' }, ahead: { dark: 0.55, light: 0.6 } },
  orbit: { body: 'rings', letters: 'Inter', fill: { dark: null, light: null }, rim: { dark: 'rgba(255,255,255,.10)', light: 'rgba(0,0,0,.08)' }, edge: { dark: null, light: null }, shadow: { dark: null, light: null },
    points: { dark: ['#3b9cff', '#64d2ff', '#bf5af2', '#8fd0ff', '#d59cf7'], light: ['#0071e3', '#32ade6', '#af52de', '#3b9cff', '#c27fe6'] },
    live: { dark: '#64d2ff', light: '#0062c4' }, ahead: { dark: 0.52, light: 0.66 } },
  bloom: {
    body: 'bloom', letters: 'Nunito',
    fill: { dark: 'linear-gradient(180deg, #1d1519, #2a1a22)', light: 'linear-gradient(180deg, #fff6f1, #ffe9ea)' },
    rim: { dark: 'rgba(255,255,255,.07)', light: 'rgba(255,255,255,.9)' },
    edge: { dark: null, light: null },
    shadow: { dark: '0 18px 40px -12px rgba(0,0,0,.8), 0 4px 12px -4px rgba(0,0,0,.5)', light: '0 2px 6px rgba(58,42,51,.06), 0 8px 20px -8px rgba(58,42,51,.12), 0 24px 48px -16px rgba(255,111,145,.32)' },
    points: { dark: ['#ff8fab', '#ffc590', '#f59a80', '#ffb3c5', '#e9a8d6'], light: ['#ff6f91', '#ffb86b', '#f08a6a', '#ff9bb3', '#e7a0d0'] },
    live: { dark: '#ff8fab', light: '#b8325a' }, ahead: { dark: 1, light: 1 },
  },
  dusk: {
    body: 'moon', letters: 'Nunito',
    fill: {
      dark: 'radial-gradient(120% 45% at 50% 108%, rgba(255,170,150,.10), rgba(255,170,150,0) 70%), linear-gradient(180deg, #15102a 0%, #241738 100%)',
      light: 'radial-gradient(120% 45% at 50% 108%, rgba(255,170,150,.16), rgba(255,170,150,0) 70%), linear-gradient(180deg, #f2ecff 0%, #f8f4ff 100%)',
    },
    rim: { dark: 'rgba(255,255,255,.10)', light: 'rgba(70,48,140,.10)' },
    edge: { dark: 'rgba(255,255,255,.14)', light: 'rgba(255,255,255,.95)' },
    shadow: { dark: '0 24px 48px -12px rgba(5,2,15,.75), 0 4px 12px -4px rgba(5,2,15,.5)', light: '0 18px 40px -12px rgba(50,30,110,.24), 0 4px 12px -4px rgba(50,30,110,.10)' },
    points: { dark: ['#fff6e6', '#ffb59e', '#cbbdff', '#ffd6c4', '#dccdff'], light: ['#6e52e6', '#c8643c', '#9b88e8', '#e08a6a', '#8a70f0'] },
    live: { dark: '#fff1dc', light: '#5b3fc4' }, ahead: { dark: 0.56, light: 0.62 },
  },
};
