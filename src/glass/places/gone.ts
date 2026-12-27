// What he lets go he can take back for five seconds; only then does she hear of it. When he leaves before that, she hears of it at once.
import { useCallback, useEffect, useRef, useState } from 'react';
import { holds } from '../../look/measures.ts';

// 'waits': it can be taken back; 'leaves': the time is over. told: call it when it is out of sight
export function useGone(act: () => void) {
  const [is, setIs] = useState<'here' | 'waits' | 'leaves'>('here'), last = useRef({ is, act, told: false });
  last.current.is = is; last.current.act = act;
  const told = useCallback(() => { if (last.current.told) return; last.current.told = true; last.current.act(); }, []);
  useEffect(() => { if (is !== 'waits') return; const x = setTimeout(() => setIs('leaves'), holds.undoMs); return () => clearTimeout(x); }, [is]);
  useEffect(() => () => { if (last.current.is !== 'here') told(); }, [told]);
  return { is, let: () => setIs('waits'), now: () => setIs('leaves'), undo: () => setIs('here'), told };
}
