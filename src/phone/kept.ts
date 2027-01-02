// The few facts the phone keeps for itself, besides her door (the Keychain) and the look: his unsent words, that she owes him an answer, that
// this door has opened before, since when he has her here, which of her things Home has told him of (their ids and nothing else), and whether it may hear her name by itself. One small file that no older build knows. It is written a moment after a change,
// and at once when the app leaves the front. A file that cannot be read, or written, costs him these facts and nothing else.
import type { TextBacking } from '../look/store.ts';

const NONE = { words: '', owes: false, opened: false, since: 0, told: '', named: false };
type Facts = typeof NONE;

export function makeKept(file: TextBacking, waitMs = 400) {
  let facts = NONE, waits: ReturnType<typeof setTimeout> | null = null;
  try {
    const was = JSON.parse(file.readSync() ?? '{}') as Partial<Facts>;
    facts = Object.fromEntries(Object.entries(NONE).map(([k, none]) => { const v = was?.[k as keyof Facts]; return [k, typeof v === typeof none ? v : none]; })) as Facts;
  } catch { /* it begins anew */ }
  const flush = () => { if (!waits) return; clearTimeout(waits); waits = null; try { file.writeSync(JSON.stringify(facts)); } catch { /* the next change tries again */ } };
  const fact = <K extends keyof Facts>(k: K) => ({ read: () => facts[k], write: (v: Facts[K]) => { if (v === facts[k]) return; facts = { ...facts, [k]: v }; waits ??= setTimeout(flush, waitMs); } });
  return { words: fact('words'), owes: fact('owes'), opened: fact('opened'), since: fact('since'), told: fact('told'), named: fact('named'), flush };
}
