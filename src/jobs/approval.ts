// Approval card state machine (row 10: ask, yes/no, record).
// - Preserves exact action and target byte-for-byte from her ask line so the server's yes record verifies them.
// - Supports slide or faceid approval, decline (no), expiration check, and all record refusal codes.
import type { NeedFromHer, NeedToHer, Why } from '../talk/needs.ts';

export type AskCard = Extract<NeedFromHer, { type: 'ask' }>;

export type ApprovalOutcome = {
  id: string;
  held: boolean;
  why?: Why;
  declined?: boolean;
  message: string;
};

export type ApprovalView = {
  current: AskCard | null;
  queued: number;
  sending: boolean;
  lastOutcome: ApprovalOutcome | null;
};

export const FIRST_APPROVAL: ApprovalView = {
  current: null,
  queued: 0,
  sending: false,
  lastOutcome: null,
};

export function explainRecord(held: boolean, why?: Why): string {
  if (held) return 'Approved and recorded.';
  if (why === 'late') return 'Expired before your confirmation arrived.';
  if (why === 'used') return 'Already answered.';
  if (why === 'changed') return 'Request details changed; not approved.';
  return 'Her server no longer has that request.';
}

export function makeApproval(o: {
  send: (j: NeedToHer) => boolean;
  now?: () => number;
  onChange: (v: ApprovalView) => void;
}) {
  const now = o.now ?? Date.now;
  let queue: AskCard[] = [];
  let sendingId: string | null = null;
  let lastOutcome: ApprovalOutcome | null = null;

  const emit = () => {
    o.onChange({
      current: queue[0] ?? null,
      queued: Math.max(0, queue.length - 1),
      sending: sendingId !== null && queue[0]?.id === sendingId,
      lastOutcome,
    });
  };

  return {
    receive(e: NeedFromHer) {
      if (e.type === 'ask') {
        if (!queue.some((a) => a.id === e.id)) {
          queue = [...queue, { type: 'ask', id: e.id, action: e.action, target: e.target, kind: e.kind, until: e.until }];
        }
        emit();
      } else if (e.type === 'record') {
        queue = queue.filter((a) => a.id !== e.id);
        if (sendingId === e.id) sendingId = null;
        lastOutcome = {
          id: e.id,
          held: e.held,
          ...(e.why ? { why: e.why } : {}),
          message: explainRecord(e.held, e.why),
        };
        emit();
      }
    },

    approve(id: string, how: 'slide' | 'faceid' = 'slide'): boolean {
      const ask = queue.find((a) => a.id === id);
      if (!ask || sendingId === id) return false;
      if (now() > ask.until) {
        queue = queue.filter((a) => a.id !== id);
        lastOutcome = { id, held: false, why: 'late', message: explainRecord(false, 'late') };
        emit();
        return false;
      }
      // Send exact action and target byte-for-byte as shown on the card.
      const sent = o.send({ type: 'yes', id: ask.id, action: ask.action, target: ask.target, how });
      if (!sent) return false;
      sendingId = id;
      emit();
      return true;
    },

    decline(id: string): boolean {
      const ask = queue.find((a) => a.id === id);
      if (!ask) return false;
      const sent = o.send({ type: 'no', id: ask.id });
      if (!sent) return false;
      queue = queue.filter((a) => a.id !== id);
      if (sendingId === id) sendingId = null;
      lastOutcome = { id, held: false, declined: true, message: 'Declined.' };
      emit();
      return true;
    },

    clearOutcome() {
      if (!lastOutcome) return;
      lastOutcome = null;
      emit();
    },

    reset() {
      queue = [];
      sendingId = null;
      lastOutcome = null;
      emit();
    },
  };
}

export type ApprovalController = ReturnType<typeof makeApproval>;
