// Cold-start talk press gate: if composer.talk is pressed before the async Keychain read resolves,
// hold that press and fire talk() as soon as the talk machine attaches; cancel on End or missing door.
export type TalkTarget = {
  talk(): Promise<void> | void;
  end(): void;
};

export function makeTalkGate() {
  let loaded = false;
  let queued = false;
  let target: TalkTarget | null = null;

  return {
    pressTalk() {
      if (target) {
        void target.talk();
        return;
      }
      if (!loaded) queued = true;
    },
    pressEnd() {
      queued = false;
      target?.end();
    },
    doorResolved(hasDoor: boolean) {
      loaded = true;
      if (!hasDoor) queued = false;
    },
    attach(next: TalkTarget) {
      target = next;
      loaded = true;
      if (queued) {
        queued = false;
        void next.talk();
      }
    },
    detach(prev?: TalkTarget) {
      if (!prev || target === prev) target = null;
    },
    hasQueued: () => queued,
  };
}

export type TalkGate = ReturnType<typeof makeTalkGate>;
