// An hour that stands before him goes on while he reads: what shows it is drawn anew when the next one is over, and each minute, so that tomorrow becomes today.
import { useEffect, useState } from 'react';

const MINUTE = 60_000;
export function useHour(hours: readonly number[]): number {
  const [at, tick] = useState(Date.now), ahead = hours.filter((h) => h > at), next = ahead.length ? Math.min(at + MINUTE, ...ahead) : 0;
  useEffect(() => { if (!next) return; const t = setTimeout(() => tick(Date.now()), Math.max(0, next - Date.now())); return () => clearTimeout(t); }, [at, next]);
  return at;
}
