import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Page, CircleButton } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { sensors, names, type Sensor } from '../../../server/src/model';
import type { useMonitor } from './useMonitor';
import { units, labels } from './telemetry';

const icons = { temperature: 'thermometer', humidity: 'water', gas: 'cloud' } as const;
type Monitor = ReturnType<typeof useMonitor>;
function Gauge({ id, monitor }: { id: Sensor; monitor: Monitor }) {
  const { ui, color, palette, ramp, sensor } = useTheme();
  const { data, gauges } = monitor;
  const { count, ratio, min, max } = gauges[id];
  const level = data.fresh ? gauges[id].level : null;
  const value = data[id];
  const { ink, fill } = sensor[id];
  const own = data.fresh ? ink : color.muted;
  const tint = level === null ? own : palette[level];
  const bar: [string, string] = !data.fresh
    ? [color.muted, color.muted]
    : level === null
      ? fill
      : ramp[level];
  const label = !data.fresh
    ? 'Dữ liệu cũ'
    : level !== null
      ? labels[level]
      : value === undefined
        ? 'Thiếu số đo'
        : count < 10
          ? 'Đang học · ' + count + '/10'
          : 'Thiếu trạng thái';
  return (
    <View style={[ui.card, s.card, { borderColor: level ? palette[level] : 'transparent' }]}>
      <View style={ui.between}>
        <View style={ui.row}>
          <LinearGradient
            colors={data.fresh ? fill : [color.muted, color.muted]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.badge}
          >
            <Ionicons name={icons[id]} color="#FFF" size={20} />
          </LinearGradient>
          <Text style={ui.body}>{names[id]}</Text>
        </View>
        <Text style={[s.pill, { color: tint, backgroundColor: tint + '1F' }]}>{label}</Text>
      </View>
      <Text style={[s.value, { color: level ? tint : own }]}>
        {value === undefined ? '—' : value + ' ' + units[id]}
      </Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={names[id]}
        accessibilityValue={{ text: (value ?? '—') + ' ' + units[id] + ' · ' + label }}
        style={[s.track, { backgroundColor: bar[1] + '2B' }]}
      >
        <LinearGradient
          colors={bar}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ width: (ratio * 100 + '%') as `${number}%`, borderRadius: 6 }}
        />
      </View>
      <View style={ui.between}>
        <Text style={ui.muted}>{min}</Text>
        <Text style={ui.muted}>
          {max} {units[id]}
        </Text>
      </View>
    </View>
  );
}
export function Alerts({
  monitor,
  back,
}: {
  monitor: ReturnType<typeof useMonitor>;
  back?: () => void;
}) {
  const { ui, color, palette } = useTheme();
  const { data, status, refresh } = monitor;
  const { summary, level } = monitor;
  const { on, remote, busy, toggle, message } = monitor;
  return (
    <Page
      title="Cảnh báo"
      back={back}
      right={<CircleButton label="Kết nối lại" icon="refresh" onPress={refresh} />}
      lead={
        <View style={{ gap: 6 }}>
          <Text
            style={[ui.metric, { fontSize: 27 }, level !== null && { color: palette[level] }]}
          >
            {summary}
          </Text>
          <Text style={ui.muted}>
            {data.fresh || !data.at
              ? status
              : 'Đo lúc ' + new Date(data.at).toLocaleString('vi-VN')}
          </Text>
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        <Pressable
          accessibilityRole="button"
          onPress={toggle}
          accessibilityState={{ disabled: busy, checked: on }}
          disabled={busy}
          style={ui.primary}
        >
          <Ionicons
            name={on ? 'notifications-off' : 'notifications'}
            color={color.base}
            size={19}
          />
          <Text style={ui.primaryText}>
            {busy ? 'Đang cập nhật…' : on ? 'Tắt thông báo' : 'Bật thông báo'}
          </Text>
        </Pressable>
        {!!message && <Text style={ui.muted}>{message}</Text>}
        {sensors.map((id) => (
          <Gauge key={id} id={id} monitor={monitor} />
        ))}
        <Text style={ui.muted}>
          {remote ? '' : 'Chỉ báo khi ứng dụng đang chạy. '}Không thay thế thiết bị báo khí gas.
        </Text>
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  card: { borderWidth: 1.5 },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 13,
    overflow: 'hidden',
    flexShrink: 1,
  },
  value: { fontSize: 28, fontWeight: '700' },
  track: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    flexDirection: 'row',
    marginVertical: 4,
  },
});
