// His 8 themes as data, in his order with Night Blue first, from his chosen looks (each look's tokens.json; the
// values are the files' own, checked by themes.test.ts when the looks' folder is given). One contract that all 8 fill, light and
// dark: the colours, the glass (blur) and the motion. What a theme has beyond them (its voice light, the shape of a line, its fonts)
// is not here: the app uses the phone's own font until each font file has his yes.
export const THEME_IDS = ['nightblue', 'clean', 'peach', 'bluehour', 'zinc', 'orbit', 'bloom', 'dusk'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type Mode = 'light' | 'dark';
export const COLOR_KEYS = ['page', 'surface', 'raised', 'ink', 'sub', 'line', 'soft', 'accent', 'accentInk', 'onAccent', 'tint', 'his', 'onHis', 'her', 'onHer', 'herLine', 'ok', 'okInk', 'bad', 'badInk', 'signal', 'signalInk', 'signalSoft', 'signalTrack', 'onSignal', 'scrim', 'cover', 'bar', 'notif', 'lockInk', 'light', 'lightRing', 'lightTrack', 'focus', 'tvBg', 'tvInk'] as const;
export type Colors = Record<(typeof COLOR_KEYS)[number], string>;   // a CSS colour that React Native draws: #rgb, #rrggbb or rgba()
export type Motion = { type: 'timing'; duration: number; bezier: [number, number, number, number] } | { type: 'spring'; mass: number; stiffness: number; damping: number };
export type Theme = {
  name: string;
  home: Mode;                                                     // the mode when the phone names none
  color: Record<Mode, Colors>;
  blur: { bar: number; sheet: number; notif: number; card: number };
  motion: { quick: Motion; move: Motion; enter: Motion; rewind: Motion; press: { kind: 'scale' | 'opacity'; value: number } };
};

export const THEMES: Record<ThemeId, Theme> = {
  nightblue: {
    name: 'Night Blue', home: 'dark',
    color: {
      light: {
        page: '#f5f5f7', surface: 'rgba(255,255,255,.72)', raised: 'rgba(252,253,255,.9)', ink: '#161a22', sub: 'rgba(22,26,34,.68)', line: 'rgba(20,40,80,.10)',
        soft: 'rgba(20,40,80,.05)', accent: '#0071e3', accentInk: '#005db9', onAccent: '#ffffff', tint: 'rgba(0,113,227,.10)', his: 'rgba(0,113,227,.14)',
        onHis: '#161a22', her: 'rgba(255,255,255,.72)', onHer: '#161a22', herLine: 'rgba(20,40,80,.10)', ok: '#2fb36a', okInk: '#1a6e42',
        bad: '#e5484d', badInk: '#b3261e', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#0b1220', cover: '#f5f5f7', bar: 'rgba(245,245,247,.62)', notif: 'rgba(255,255,255,.6)', lockInk: '#161a22',
        light: '#3b9cff', lightRing: '#0071e3', lightTrack: 'rgba(0,113,227,.16)', focus: 'rgba(0,113,227,.35)', tvBg: '#06070a', tvInk: '#f2f2f5',
      },
      dark: {
        page: '#06070a', surface: 'rgba(255,255,255,.06)', raised: 'rgba(36,40,50,.84)', ink: '#f2f2f5', sub: 'rgba(242,242,245,.55)', line: 'rgba(255,255,255,.10)',
        soft: 'rgba(255,255,255,.07)', accent: '#3b9cff', accentInk: '#3b9cff', onAccent: '#06070a', tint: 'rgba(59,156,255,.14)', his: 'rgba(255,255,255,.12)',
        onHis: '#f2f2f5', her: 'rgba(255,255,255,.06)', onHer: '#f2f2f5', herLine: 'rgba(255,255,255,.10)', ok: '#7ad7a0', okInk: '#7ad7a0',
        bad: '#ff7b72', badInk: '#ff8a80', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#020203', cover: '#06070a', bar: 'rgba(6,7,10,.55)', notif: 'rgba(32,35,44,.58)', lockInk: '#f2f2f5',
        light: '#3b9cff', lightRing: '#3b9cff', lightTrack: 'rgba(59,156,255,.16)', focus: 'rgba(59,156,255,.45)', tvBg: '#06070a', tvInk: '#f2f2f5',
      },
    },
    blur: { bar: 24, sheet: 24, notif: 24, card: 24 },
    motion: { quick: { type: 'timing', duration: 120, bezier: [0.2, 0.8, 0.2, 1] }, move: { type: 'timing', duration: 240, bezier: [0.2, 0.8, 0.2, 1] }, enter: { type: 'timing', duration: 360, bezier: [0.2, 0.8, 0.2, 1] }, rewind: { type: 'spring', mass: 1, stiffness: 400, damping: 40 }, press: { kind: 'scale', value: 0.96 } },
  },
  clean: {
    name: 'Clean Blue', home: 'light',
    color: {
      light: {
        page: '#f5f5f7', surface: '#ffffff', raised: '#ffffff', ink: '#1d1d1f', sub: '#6e6e73', line: '#e4e4e9',
        soft: '#f2f2f5', accent: '#0071e3', accentInk: '#0062c4', onAccent: '#ffffff', tint: 'rgba(0,113,227,.1)', his: '#0071e3',
        onHis: '#ffffff', her: '#ffffff', onHer: '#1d1d1f', herLine: '#e4e4e9', ok: '#34c759', okInk: '#1d7a34',
        bad: '#ff3b30', badInk: '#c4271d', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#0b0b0d', cover: '#f5f5f7', bar: 'rgba(245,245,247,.84)', notif: 'rgba(255,255,255,.78)', lockInk: '#1d1d1f',
        light: '#0071e3', lightRing: '#0071e3', lightTrack: 'rgba(0,113,227,.14)', focus: 'rgba(0,113,227,.35)', tvBg: '#0b0b0d', tvInk: '#f5f5f7',
      },
      dark: {
        page: '#121214', surface: '#1e1e22', raised: '#1e1e22', ink: '#f5f5f7', sub: '#9a9aa2', line: '#2e2e34',
        soft: '#26262b', accent: '#3b9cff', accentInk: '#3b9cff', onAccent: '#1e1e22', tint: 'rgba(59,156,255,.16)', his: '#3b9cff',
        onHis: '#1e1e22', her: '#1e1e22', onHer: '#f5f5f7', herLine: '#2e2e34', ok: '#34c759', okInk: '#34c759',
        bad: '#ff3b30', badInk: '#ff6961', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#0b0b0d', cover: '#121214', bar: 'rgba(18,18,20,.84)', notif: 'rgba(30,30,34,.78)', lockInk: '#f5f5f7',
        light: '#3b9cff', lightRing: '#3b9cff', lightTrack: 'rgba(59,156,255,.16)', focus: 'rgba(59,156,255,.35)', tvBg: '#0b0b0d', tvInk: '#f5f5f7',
      },
    },
    blur: { bar: 16, sheet: 0, notif: 24, card: 0 },
    motion: { quick: { type: 'timing', duration: 120, bezier: [0.2, 0.8, 0.2, 1] }, move: { type: 'timing', duration: 240, bezier: [0.2, 0.8, 0.2, 1] }, enter: { type: 'timing', duration: 360, bezier: [0.2, 0.8, 0.2, 1] }, rewind: { type: 'spring', mass: 1, stiffness: 400, damping: 40 }, press: { kind: 'scale', value: 0.98 } },
  },
  peach: {
    name: 'Night Peach', home: 'dark',
    color: {
      light: {
        page: '#fbf6f0', surface: 'rgba(255,255,255,.72)', raised: 'rgba(255,252,248,.9)', ink: '#241c16', sub: 'rgba(36,28,22,.68)', line: 'rgba(60,40,20,.10)',
        soft: 'rgba(60,40,20,.05)', accent: '#d9682f', accentInk: '#9e4118', onAccent: '#241c16', tint: 'rgba(217,104,47,.12)', his: 'rgba(255,183,140,.36)',
        onHis: '#241c16', her: 'rgba(255,255,255,.72)', onHer: '#241c16', herLine: 'rgba(60,40,20,.10)', ok: '#2fb36a', okInk: '#1a6e42',
        bad: '#e5484d', badInk: '#b3261e', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#2a1d14', cover: '#fbf6f0', bar: 'rgba(251,246,240,.62)', notif: 'rgba(255,255,255,.6)', lockInk: '#241c16',
        light: '#ffb78c', lightRing: '#d9682f', lightTrack: 'rgba(217,104,47,.16)', focus: 'rgba(217,104,47,.35)', tvBg: '#06070a', tvInk: '#f2f2f5',
      },
      dark: {
        page: '#06070a', surface: 'rgba(255,255,255,.06)', raised: 'rgba(40,38,46,.84)', ink: '#f2f2f5', sub: 'rgba(242,242,245,.55)', line: 'rgba(255,255,255,.10)',
        soft: 'rgba(255,255,255,.07)', accent: '#ffb78c', accentInk: '#ffb78c', onAccent: '#06070a', tint: 'rgba(255,183,140,.14)', his: 'rgba(255,255,255,.12)',
        onHis: '#f2f2f5', her: 'rgba(255,255,255,.06)', onHer: '#f2f2f5', herLine: 'rgba(255,255,255,.10)', ok: '#7ad7a0', okInk: '#7ad7a0',
        bad: '#ff7b72', badInk: '#ff8a80', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#020203', cover: '#06070a', bar: 'rgba(6,7,10,.55)', notif: 'rgba(36,33,40,.58)', lockInk: '#f2f2f5',
        light: '#ffb78c', lightRing: '#ffb78c', lightTrack: 'rgba(255,183,140,.16)', focus: 'rgba(255,183,140,.45)', tvBg: '#06070a', tvInk: '#f2f2f5',
      },
    },
    blur: { bar: 24, sheet: 24, notif: 24, card: 24 },
    motion: { quick: { type: 'timing', duration: 160, bezier: [0.2, 0.8, 0.2, 1] }, move: { type: 'spring', mass: 1, stiffness: 170, damping: 26 }, enter: { type: 'spring', mass: 1, stiffness: 120, damping: 20 }, rewind: { type: 'spring', mass: 1, stiffness: 170, damping: 26 }, press: { kind: 'scale', value: 0.96 } },
  },
  bluehour: {
    name: 'Blue Hour', home: 'dark',
    color: {
      light: {
        page: '#f1f3fa', surface: 'rgba(255,255,255,.78)', raised: 'rgba(255,255,255,.94)', ink: '#0e1430', sub: '#4f5978', line: 'rgba(30,50,120,.11)',
        soft: 'rgba(30,50,120,.05)', accent: '#0071e3', accentInk: '#0057b8', onAccent: '#ffffff', tint: 'rgba(0,113,227,.10)', his: '#1a6be2',
        onHis: '#ffffff', her: 'rgba(255,255,255,.82)', onHer: '#0e1430', herLine: 'rgba(30,50,120,.10)', ok: '#28b463', okInk: '#16703c',
        bad: '#e5484d', badInk: '#b3261e', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#0b1026', cover: '#f1f3fa', bar: 'rgba(241,243,250,.62)', notif: 'rgba(255,255,255,.62)', lockInk: '#0e1430',
        light: '#0071e3', lightRing: '#0071e3', lightTrack: 'rgba(0,113,227,.14)', focus: 'rgba(0,113,227,.35)', tvBg: '#05060d', tvInk: '#eef2ff',
      },
      dark: {
        page: '#070a17', surface: 'rgba(255,255,255,.07)', raised: 'rgba(16,21,42,.92)', ink: '#eef2ff', sub: '#9ba7c9', line: 'rgba(190,210,255,.12)',
        soft: 'rgba(255,255,255,.07)', accent: '#3b9cff', accentInk: '#7dbcff', onAccent: '#04101f', tint: 'rgba(59,156,255,.16)', his: 'rgba(70,135,255,.50)',
        onHis: '#ffffff', her: 'rgba(255,255,255,.07)', onHer: '#eef2ff', herLine: 'rgba(190,210,255,.10)', ok: '#5fe08f', okInk: '#5fe08f',
        bad: '#ff6b6b', badInk: '#ff8a80', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#02030a', cover: '#070a17', bar: 'rgba(9,13,32,.58)', notif: 'rgba(30,38,74,.50)', lockInk: '#f4f6ff',
        light: '#3b9cff', lightRing: '#8cc6ff', lightTrack: 'rgba(59,156,255,.16)', focus: 'rgba(102,174,255,.45)', tvBg: '#05060d', tvInk: '#eef2ff',
      },
    },
    blur: { bar: 28, sheet: 30, notif: 28, card: 24 },
    motion: { quick: { type: 'timing', duration: 120, bezier: [0.2, 0.8, 0.2, 1] }, move: { type: 'timing', duration: 240, bezier: [0.2, 0.8, 0.2, 1] }, enter: { type: 'timing', duration: 360, bezier: [0.2, 0.8, 0.2, 1] }, rewind: { type: 'spring', mass: 1, stiffness: 170, damping: 26 }, press: { kind: 'scale', value: 0.96 } },
  },
  zinc: {
    name: 'Zinc', home: 'dark',
    color: {
      light: {
        page: '#fafafa', surface: '#ffffff', raised: '#f4f4f5', ink: '#09090b', sub: '#52525b', line: '#e4e4e7',
        soft: '#f4f4f5', accent: '#5ad1f5', accentInk: '#0e7490', onAccent: '#031419', tint: 'rgba(14,116,144,.08)', his: '#f4f4f5',
        onHis: '#09090b', her: '#fafafa', onHer: '#09090b', herLine: '#e4e4e7', ok: '#16a34a', okInk: '#15803d',
        bad: '#dc2626', badInk: '#b91c1c', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#09090b', cover: '#fafafa', bar: 'rgba(250,250,250,.78)', notif: 'rgba(255,255,255,.84)', lockInk: '#09090b',
        light: '#0891b2', lightRing: '#0891b2', lightTrack: 'rgba(14,116,144,.14)', focus: 'rgba(14,116,144,.25)', tvBg: '#09090b', tvInk: '#fafafa',
      },
      dark: {
        page: '#09090b', surface: '#0f0f12', raised: '#18181b', ink: '#fafafa', sub: '#a1a1aa', line: '#27272a',
        soft: '#18181b', accent: '#5ad1f5', accentInk: '#5ad1f5', onAccent: '#031419', tint: 'rgba(90,209,245,.12)', his: '#18181b',
        onHis: '#fafafa', her: '#09090b', onHer: '#fafafa', herLine: '#27272a', ok: '#22c55e', okInk: '#4ade80',
        bad: '#ef4444', badInk: '#f87171', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#000000', cover: '#09090b', bar: 'rgba(9,9,11,.78)', notif: 'rgba(15,15,18,.84)', lockInk: '#fafafa',
        light: '#5ad1f5', lightRing: '#5ad1f5', lightTrack: 'rgba(90,209,245,.16)', focus: 'rgba(90,209,245,.35)', tvBg: '#09090b', tvInk: '#fafafa',
      },
    },
    blur: { bar: 14, sheet: 0, notif: 14, card: 0 },
    motion: { quick: { type: 'timing', duration: 160, bezier: [0.2, 0.9, 0.25, 1] }, move: { type: 'timing', duration: 200, bezier: [0.2, 0.9, 0.25, 1] }, enter: { type: 'timing', duration: 240, bezier: [0.2, 0.9, 0.25, 1] }, rewind: { type: 'spring', mass: 1, stiffness: 400, damping: 40 }, press: { kind: 'scale', value: 0.98 } },
  },
  orbit: {
    name: 'Orbit', home: 'dark',
    color: {
      light: {
        page: '#f5f5f7', surface: '#ffffff', raised: '#ffffff', ink: '#1d1d1f', sub: '#636366', line: 'rgba(0,0,0,.08)',
        soft: 'rgba(0,0,0,.04)', accent: '#0071e3', accentInk: '#0062c4', onAccent: '#ffffff', tint: 'rgba(0,113,227,.1)', his: 'rgba(0,113,227,.1)',
        onHis: '#1d1d1f', her: 'rgba(245,245,247,0)', onHer: '#1d1d1f', herLine: 'rgba(0,0,0,.08)', ok: '#34c759', okInk: '#1a7031',
        bad: '#ff3b30', badInk: '#c4271d', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#0b0b0d', cover: '#f5f5f7', bar: 'rgba(245,245,247,.82)', notif: 'rgba(255,255,255,.78)', lockInk: '#1d1d1f',
        light: '#0071e3', lightRing: '#0071e3', lightTrack: 'rgba(0,113,227,.14)', focus: 'rgba(0,113,227,.35)', tvBg: '#000000', tvInk: '#f5f5f7',
      },
      dark: {
        page: '#000000', surface: '#1c1c1e', raised: '#1c1c1e', ink: '#f5f5f7', sub: '#8e8e93', line: 'rgba(255,255,255,.08)',
        soft: 'rgba(255,255,255,.04)', accent: '#3b9cff', accentInk: '#3b9cff', onAccent: '#000000', tint: 'rgba(59,156,255,.16)', his: 'rgba(59,156,255,.16)',
        onHis: '#f5f5f7', her: 'rgba(0,0,0,0)', onHer: '#f5f5f7', herLine: 'rgba(255,255,255,.08)', ok: '#30d158', okInk: '#30d158',
        bad: '#ff453a', badInk: '#ff453a', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#000000', cover: '#000000', bar: 'rgba(0,0,0,.72)', notif: 'rgba(28,28,30,.72)', lockInk: '#f5f5f7',
        light: '#3b9cff', lightRing: '#3b9cff', lightTrack: 'rgba(59,156,255,.16)', focus: 'rgba(59,156,255,.35)', tvBg: '#000000', tvInk: '#f5f5f7',
      },
    },
    blur: { bar: 20, sheet: 0, notif: 24, card: 0 },
    motion: { quick: { type: 'timing', duration: 160, bezier: [0.2, 0.8, 0.2, 1] }, move: { type: 'timing', duration: 250, bezier: [0.2, 0.8, 0.2, 1] }, enter: { type: 'timing', duration: 280, bezier: [0.2, 0.8, 0.2, 1] }, rewind: { type: 'spring', mass: 1, stiffness: 400, damping: 40 }, press: { kind: 'opacity', value: 0.6 } },
  },
  bloom: {
    name: 'Soft Bloom', home: 'light',
    color: {
      light: {
        page: '#fff6f1', surface: '#ffffff', raised: '#ffffff', ink: '#3a2a33', sub: '#765f6b', line: '#f0dcd6',
        soft: '#fcebe7', accent: '#ff6f91', accentInk: '#b8325a', onAccent: '#3a2a33', tint: 'rgba(255,111,145,.12)', his: '#ff6f91',
        onHis: '#3a2a33', her: '#ffe3ec', onHer: '#3a2a33', herLine: 'rgba(255,111,145,.12)', ok: '#34c759', okInk: '#1d7a34',
        bad: '#ff3b30', badInk: '#c4271d', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#2a1820', cover: '#fff6f1', bar: 'rgba(255,246,241,.84)', notif: 'rgba(255,255,255,.8)', lockInk: '#3a2a33',
        light: '#ff6f91', lightRing: '#ff6f91', lightTrack: 'rgba(255,111,145,.14)', focus: 'rgba(255,111,145,.4)', tvBg: '#140e11', tvInk: '#ffeef2',
      },
      dark: {
        page: '#1d1519', surface: '#2a1f25', raised: '#2f2329', ink: '#ffeef2', sub: '#b79aa6', line: '#3a2b33',
        soft: '#3a2a32', accent: '#ff8fab', accentInk: '#ff8fab', onAccent: '#2a1f25', tint: 'rgba(255,143,171,.16)', his: '#ff8fab',
        onHis: '#2a1f25', her: '#3a2430', onHer: '#ffeef2', herLine: 'rgba(255,143,171,.12)', ok: '#34c759', okInk: '#34c759',
        bad: '#ff3b30', badInk: '#ff6961', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#0d0809', cover: '#1d1519', bar: 'rgba(29,21,25,.84)', notif: 'rgba(42,31,37,.8)', lockInk: '#ffeef2',
        light: '#ff8fab', lightRing: '#ff8fab', lightTrack: 'rgba(255,143,171,.14)', focus: 'rgba(255,143,171,.4)', tvBg: '#140e11', tvInk: '#ffeef2',
      },
    },
    blur: { bar: 20, sheet: 0, notif: 24, card: 0 },
    motion: { quick: { type: 'spring', mass: 1, stiffness: 400, damping: 24 }, move: { type: 'spring', mass: 1, stiffness: 260, damping: 18 }, enter: { type: 'spring', mass: 1, stiffness: 180, damping: 14 }, rewind: { type: 'spring', mass: 1, stiffness: 400, damping: 24 }, press: { kind: 'scale', value: 0.92 } },
  },
  dusk: {
    name: 'Lavender Dusk', home: 'dark',
    color: {
      light: {
        page: '#f6f2ff', surface: 'rgba(255,255,255,.82)', raised: 'rgba(255,255,255,.94)', ink: '#231a3a', sub: '#5f5480', line: 'rgba(70,48,140,.12)',
        soft: 'rgba(91,63,196,.07)', accent: '#6e52e6', accentInk: '#5b3fc4', onAccent: '#ffffff', tint: 'rgba(110,82,230,.10)', his: '#e4dbff',
        onHis: '#231a3a', her: '#fcfbff', onHer: '#231a3a', herLine: 'rgba(70,48,140,.10)', ok: '#2fb36a', okInk: '#1a6e42',
        bad: '#e5484d', badInk: '#b3261e', signal: '#ff9500', signalInk: '#a34a00', signalSoft: '#fff4e5', signalTrack: '#ffdcae',
        onSignal: '#1d1d1f', scrim: '#1c1430', cover: '#f6f2ff', bar: 'rgba(246,242,255,.66)', notif: 'rgba(255,255,255,.62)', lockInk: '#231a3a',
        light: '#b9a7ff', lightRing: '#6e52e6', lightTrack: 'rgba(110,82,230,.16)', focus: 'rgba(110,82,230,.35)', tvBg: '#0d0a1a', tvInk: '#f1ecff',
      },
      dark: {
        page: '#1c1432', surface: 'rgba(255,255,255,.07)', raised: 'rgba(46,36,74,.94)', ink: '#f1ecff', sub: '#b4a9d6', line: 'rgba(255,255,255,.10)',
        soft: 'rgba(255,255,255,.07)', accent: '#b9a7ff', accentInk: '#cbbdff', onAccent: '#1a1230', tint: 'rgba(185,167,255,.16)', his: '#bfaeff',
        onHis: '#1a1230', her: '#2d2447', onHer: '#f1ecff', herLine: 'rgba(255,255,255,.09)', ok: '#7ee0a8', okInk: '#7ee0a8',
        bad: '#ff8a8a', badInk: '#ff9b94', signal: '#ff9500', signalInk: '#ffa733', signalSoft: '#33260f', signalTrack: '#5c3d0d',
        onSignal: '#1d1d1f', scrim: '#07050f', cover: '#15102a', bar: 'rgba(21,16,42,.62)', notif: 'rgba(52,40,86,.56)', lockInk: '#f6f1ff',
        light: '#b9a7ff', lightRing: '#b9a7ff', lightTrack: 'rgba(185,167,255,.16)', focus: 'rgba(185,167,255,.45)', tvBg: '#0d0a1a', tvInk: '#f1ecff',
      },
    },
    blur: { bar: 24, sheet: 24, notif: 24, card: 0 },
    motion: { quick: { type: 'timing', duration: 170, bezier: [0.25, 0.8, 0.25, 1] }, move: { type: 'spring', mass: 1, stiffness: 150, damping: 22 }, enter: { type: 'spring', mass: 1, stiffness: 110, damping: 18 }, rewind: { type: 'spring', mass: 1, stiffness: 170, damping: 26 }, press: { kind: 'scale', value: 0.95 } },
  },
};
export const FIRST_THEME: ThemeId = 'nightblue';

// the colours of a theme for the phone's mode (null or another value: the theme's own home)
export const colorsOf = (id: ThemeId, mode: string | null | undefined): Colors => THEMES[id].color[mode === 'light' || mode === 'dark' ? mode : THEMES[id].home];
