import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    let receivedUpdate = false;
    let mounted = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      receivedUpdate = true;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted && !receivedUpdate) setReduced(value);
    }).catch(() => {});
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
