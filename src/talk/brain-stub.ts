// What her server answers at /companion/brain, made up: who thinks for her, and his choice. Pure, so that the stub of her door (door-stub.ts), the tests and the
// mockup answer alike. His choice holds for six hours here (at home it ends at noon), and the one that is used up is so for five days from now.
const HOUR = 3_600_000, at = (ms: number) => new Date(Date.now() + ms).toISOString();
type Pick = { brain: string; effort: string; at: string; until: string | null };

export function makeBrainStub(first: Pick | null = null) {
  const usual = { brain: 'opus', effort: 'low' }, out = at(5 * 24 * HOUR);
  const brains: { id: string; name: string; can: boolean; why?: string; until?: string }[] = [
    { id: 'opus', name: 'Opus', can: true }, { id: 'fable', name: 'Fable', can: false, why: 'used up', until: out }, { id: 'sonnet', name: 'Sonnet', can: true }, { id: 'haiku', name: 'Haiku', can: true }, { id: 'own', name: 'Qwen', can: false, why: 'asleep' },
  ];
  const efforts = [['low', 'low'], ['medium', 'medium'], ['high', 'high'], ['xhigh', 'extra'], ['max', 'max']].map(([id, name]) => ({ id, name }));
  let pick = first;
  // a choice that cannot think now is kept, and the usual one thinks until then
  const stands = () => ({ now: { brain: brains.find((b) => b.id === pick?.brain && b.can)?.id ?? usual.brain, effort: pick?.effort ?? usual.effort }, usual, pick, brains, efforts });
  return {
    get: (): [code: number, body: object] => [200, stands()],
    post(j: { brain?: unknown; effort?: unknown; keep?: unknown; usual?: unknown } | null): [code: number, body: object] {
      if (j?.usual === true) { pick = null; return [200, stands()]; }
      const brain = brains.find((b) => b.id === j?.brain), effort = efforts.find((e) => e.id === j?.effort);
      if ((!brain && !effort) || (j?.brain !== undefined && !brain) || (j?.effort !== undefined && !effort)) return [400, { error: 'unknown word' }];
      if (brain && !brain.can) return [409, { error: brain.why }];
      pick = { brain: brain?.id ?? pick?.brain ?? usual.brain, effort: effort?.id ?? pick?.effort ?? usual.effort, at: at(0), until: j?.keep === true ? null : at(6 * HOUR) };
      return [200, stands()];
    },
  };
}
