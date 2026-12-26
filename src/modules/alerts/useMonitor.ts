import { useState, useEffect } from 'react';
import { AppState } from 'react-native';
import { watchSensors } from './service';
import { highestLevel } from '../../../server/src/model';
export function useMonitor() {
  const [raw, setRaw] = useState<unknown>();
  const [status, setStatus] = useState('Đang kết nối…');
  const [now, tick] = useState(Date.now);
  const [attempt, retry] = useState(0);
  useEffect(
    () =>
      watchSensors((value, label) => {
        tick(Date.now());
        setRaw(value);
        setStatus(label);
      }),
    [attempt],
  );
  useEffect(() => {
    const interval = setInterval(() => tick(Date.now()), 5000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick(Date.now());
    });
    return () => {
      listener.remove();
      clearInterval(interval);
    };
  }, []);

  return { raw, status, now, level: highestLevel(raw, now), refresh: () => retry((a) => a + 1) };
}
