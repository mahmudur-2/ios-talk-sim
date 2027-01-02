// src/phone/hand.ts: two doors of the iPhone that only he opens (modules/hand), for the screens to come. Nothing here asks him anything by itself.
// - his calendar: read when he asks what is on it. iOS asks him once, at that moment; a no stays a no until he changes it in the iPhone's Settings.
// - a draft in Messages: her words stand in Apple's own sheet, and he sends them himself.
export type Entry = { what: string; from: number; to: number; whole: boolean; of: string; where?: string; off?: true };     // whole: all day; of: the name of the calendar; off: called off
export type NativeHand = {
  sees(): string;
  day(from: number, to: number): Promise<{ may: boolean; more?: boolean; all?: Entry[] }>;
  write(to: string[], text: string): Promise<string>;
};
export type Days = { sees: () => 'yes' | 'no' | 'ask'; read: (from: number, to: number) => Promise<{ all: readonly Entry[]; more: boolean } | 'no'> };
const DAY = 24 * 60 * 60_000, MOST = 31 * DAY;

export function makeHand(native: NativeHand | null): { days: Days; hand: (text: string, to?: string) => Promise<boolean> } | null {
  if (!native) return null;
  return {
    days: {
      sees: () => { const s = native.sees(); return s === 'yes' || s === 'ask' ? s : 'no'; },
      // at most a month at once, and nothing that is called off
      async read(from, to) {
        const r = await native.day(from, Math.min(to, from + MOST)).catch(() => null);
        return r?.may ? { all: (r.all ?? []).filter((e) => !e.off), more: r.more === true || to > from + MOST } : 'no';
      },
    },
    hand: async (text, to) => (await native.write(to ? [to] : [], text).catch(() => 'none')) === 'sent',
  };
}
