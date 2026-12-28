import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page, CircleButton } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { sensors, names, type Sensor } from '../../../server/src/model';
import type { useMonitor } from './useMonitor';
import { units, labels } from './telemetry';

const icons = { temperature: 'thermometer', humidity: 'water', gas: 'cloud' } as const;
type Monitor = ReturnType<typeof useMonitor>;
function Gauge({ id, monitor }: { id: Sensor; monitor: Monitor }) {
  const { ui, color, palette, signal } = useTheme();
  const { data, gauges } = monitor;
  const { count, ratio, min, max } = gauges[id];
  const level = data.fresh ? gauges[id].level : null;
  const value = data[id];
  const tint = level === null ? color.muted : palette[level];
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
    <View style={ui.card}>
      <View style={ui.between}>
        <View style={ui.row}>
          <Ionicons name={icons[id]} color={tint} size={22} />
          <Text style={ui.body}>{names[id]}</Text>
        </View>
        <Text style={{ color: tint, fontWeight: '600' }}>{label}</Text>
      </View>
      <Text
        style={[s.value, { color: level ? tint : data.fresh ? color.text : color.muted }]}
      >
        {value === undefined ? '—' : value + ' ' + units[id]}
      </Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={names[id]}
        accessibilityValue={{ text: (value ?? '—') + ' ' + units[id] + ' · ' + label }}
        style={[s.track, { backgroundColor: color.divider }]}
      >
        <View
          style={{
            width: (ratio * 100 + '%') as `${number}%`,
            backgroundColor: level === null ? color.muted : signal[level],
            borderRadius: 6,
          }}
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
  value: { fontSize: 28, fontWeight: '700' },
  track: {
    height: 10,

    borderRadius: 6,
    flexDirection: 'row',
    marginVertical: 6,
    marginHorizontal: 6,
  },
});
