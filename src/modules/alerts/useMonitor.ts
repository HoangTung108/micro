import { useState, useEffect, useRef, useMemo } from 'react';
import { AppState } from 'react-native';
import { watchSensors } from './watchSensors';
import { sensors } from '../../../server/src/model';
import { connect, enabled, start, subscribe, notify } from './service';
import {
  telemetry,
  assess,
  labels,
  remember,
  alertMessage,
  type History,
  type Risk,
} from './telemetry';
export function useMonitor() {
  const [history, store] = useState<History>([]);
  const [on, setOn] = useState(false);
  const [remote, setRemote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const previous = useRef<Partial<Risk>>({});
  const loading = useRef(false);
  async function toggle() {
    if (loading.current) return;
    loading.current = true;
    setBusy(true);
    setMessage('');
    try {
      await subscribe(!on);
      setOn(!on);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể đổi quyền thông báo.');
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }
  function check() {
    enabled()
      .then((value) => {
        if (!loading.current) setOn(value);
      })
      .catch(() => setOn(false));
  }
  useEffect(() => {
    start()
      .then((value) => {
        if (!loading.current) setOn(value);
      })
      .catch(() => setOn(false));
  }, []);
  useEffect(() => {
    setRemote(false);
    if (!on) return;
    let current = true;
    connect()
      .then((value) => current && setRemote(value))
      .catch((error) => console.warn('Push registration failed', error));
    return () => {
      current = false;
    };
  }, [on]);
  const [raw, setRaw] = useState<unknown>();
  const [status, setStatus] = useState('Đang kết nối…');
  const [now, tick] = useState(Date.now);
  const [attempt, retry] = useState(0);
  useEffect(
    () =>
      watchSensors((value, label) => {
        const time = Date.now();
        tick(time);
        store((old) => remember(old, telemetry(value, time)));
        setRaw(value);
        setStatus(label);
      }),
    [attempt],
  );
  useEffect(() => {
    const interval = setInterval(() => tick(Date.now()), 5000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        tick(Date.now());
        check();
      }
    });
    return () => {
      listener.remove();
      clearInterval(interval);
    };
  }, []);

  const data = useMemo(() => telemetry(raw, now), [raw, now]);
  const { gauges, risk, level } = useMemo(() => assess(data, history), [data, history]);
  useEffect(() => {
    if (!on) {
      previous.current = {};
      return;
    }
    if (!data.fresh) return;
    const alert = alertMessage(previous.current, risk, data);
    previous.current = risk;
    if (alert)
      notify(alert).catch(() => {
        previous.current = {};
        setMessage('Không gửi được thông báo. Kiểm tra quyền trong Cài đặt.');
      });
  }, [on, data, risk]);
  const received = raw != null;
  const summary = !received
    ? 'Chưa có số đo'
    : !data.at
      ? 'Sai thời gian đo'
      : !data.fresh
        ? 'Dữ liệu cũ'
        : level !== null
          ? labels[level]
          : data.alarm === undefined || sensors.some((id) => data[id] === undefined)
            ? 'Thiếu dữ liệu'
            : 'Đang học';
  return {
    data,
    gauges,
    on,
    remote,
    busy,
    toggle,
    message,
    summary,
    status,
    level,
    refresh: () => retry((a) => a + 1),
  };
}
