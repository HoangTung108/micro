import type { Sensor } from './model';
import { alertMessage, assess, remember, telemetry, type History, type Risk } from './telemetry';

const repeatAfter = 5 * 60000;
export type WatchState = {
  history?: History;
  risk?: Partial<Risk>;
  sent?: Partial<Record<Sensor, { level: 1 | 2; at: number }>>;
};

/** Folds one ESP32 frame into the stored state and returns the alert to push, if any. */
export function advance(state: WatchState | null, raw: unknown, now: number) {
  const data = telemetry(raw, now);
  const history = state?.history ?? [];
  const last = history[history.length - 1];
  if (!data.fresh || (last?.at ?? 0) >= data.at!) return;
  const { risk } = assess(data, history);
  const sent = { ...state?.sent };
  // A reading that hovers around a limit must not push again and again.
  const known: Partial<Risk> = { ...state?.risk };
  for (const [id, { level, at }] of Object.entries(sent) as [Sensor, { level: 1 | 2; at: number }][])
    if (now - at < repeatAfter) known[id] = Math.max(level, known[id] ?? 0) as 1 | 2;
  const alert = alertMessage(known, risk, data);
  for (const id of alert?.sensors ?? []) sent[id] = { level: risk[id] as 1 | 2, at: now };
  const next: WatchState = { history: remember(history, data), risk, sent };
  // Realtime Database rejects undefined values.
  return { alert, state: JSON.parse(JSON.stringify(next)) as WatchState };
}
