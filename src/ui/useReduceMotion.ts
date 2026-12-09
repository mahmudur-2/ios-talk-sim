// Subscribe to the phone's reduce-motion accessibility setting (React Native 0.88.1 AccessibilityInfo API).
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => { if (active) setReduced(on); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => {
      if (active) setReduced(on);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
