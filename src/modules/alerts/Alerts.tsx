import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page, CircleButton } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { sensors, names, type Sensor } from '../../../server/src/model';
import type { useMonitor } from './useMonitor';
import { deviceId, units, labels } from './telemetry';

const icons = { temperature: 'thermometer', humidity: 'water', gas: 'cloud' } as const;
type Monitor = ReturnType<typeof useMonitor>;
function Gauge({ id, monitor }: { id: Sensor; monitor: Monitor }) {
  const { ui, color, palette, signal } = useTheme();
  const { data, gauges } = monitor;
  const { level, limits, count, ratio, min, max } = gauges[id];
  const value = data[id];
  const gas = id === 'gas';
  const accent = { temperature: color.orange, humidity: color.blue, gas: color.violet }[id];
  const tint = !data.fresh ? color.muted : level === null ? accent : signal[level];
  const label = !data.fresh
    ? 'Chưa có dữ liệu mới'
    : level !== null
      ? labels[level]
      : value === undefined
        ? 'Thiếu số đo'
        : count < 10
          ? 'Đang học · ' + count + '/10'
          : 'Thiếu trạng thái';
  const fmt = (n: number) => Number(n.toFixed(2));
  return (
    <View style={ui.card}>
      <View style={ui.between}>
        <View style={ui.row}>
          <Ionicons name={icons[id]} color={accent} size={22} />
          <Text style={ui.body}>{names[id]}</Text>
        </View>
        <Text style={ui.muted}>{gas ? 'MQ-6' : 'DHT22'}</Text>
      </View>
      <View style={[ui.between, { flexWrap: 'wrap' }]}>
        <Text style={[s.value, { color: data.fresh ? color.text : color.muted }]}>
          {value === undefined ? '—' : value + ' ' + units[id]}
        </Text>
        <Text style={{ color: level === null ? color.muted : palette[level], fontWeight: '600' }}>
          {label}
        </Text>
      </View>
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
            backgroundColor: tint,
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
      {limits && data.fresh && (
        <>
          <Text style={ui.muted}>
            Mức thường gặp · {fmt(limits.center)} {units[id]}
          </Text>
          <View style={[ui.row, { flexWrap: 'wrap' }]}>
            {[limits.warning, limits.critical].map((v, i) => (
              <Text key={i} style={{ color: palette[i + 1] }}>
                {gas ? 'Tăng' : 'Lệch'} ≥ {fmt(v)} {units[id]}
              </Text>
            ))}
          </View>
        </>
      )}
      {gas && (
        <>
          <Text style={ui.muted}>
            Điện áp ADC {data.adcVolts ?? '—'} V · Cảm biến {data.sensorVolts ?? '—'} V
          </Text>
          <Text style={{ color: tint }}>
            {data.fresh ? '' : 'Bản ghi cuối · '}
            {data.alarm === undefined
              ? 'Thiếu trạng thái báo động'
              : data.alarm
                ? 'MQ-6 báo động'
                : 'MQ-6 không báo động'}
          </Text>
        </>
      )}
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
  const { summary } = monitor;
  const { on, busy, toggle, message } = monitor;
  return (
    <Page
      title="Cảnh báo"
      back={back}
      right={<CircleButton label="Kết nối lại" icon="refresh" onPress={refresh} />}
      lead={
        <View style={{ gap: 6 }}>
          <Text style={ui.caption}>TRẠNG THÁI CẢM BIẾN</Text>
          <Text style={[ui.metric, { fontSize: 27 }]}>{summary}</Text>
          <Text style={ui.muted}>{status}</Text>
          <Text style={ui.muted}>ESP32 · {deviceId}</Text>
          {data.at && (
            <Text style={ui.muted}>Lần đo cuối · {new Date(data.at).toLocaleString('vi-VN')}</Text>
          )}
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
        <Text style={ui.muted}>
          {on ? 'Đã bật. ' : ''}Thông báo trên máy khi ứng dụng đang chạy và mức nguy hiểm tăng.
          ESP32 báo gas sẽ được ưu tiên ngay.
        </Text>
        <View style={[ui.row, { flexWrap: 'wrap' }]}>
          {labels.map((text, i) => (
            <Text key={i} style={{ color: palette[i] }}>
              ● {text}
            </Text>
          ))}
        </View>
        {sensors.map((id) => (
          <Gauge key={id} id={id} monitor={monitor} />
        ))}
        <Text style={ui.muted}>
          Phân tích 10–30 mẫu trước trong 30 phút. Màu biểu thị độ lệch so với lịch sử, không xác
          nhận an toàn. MQ-6 hiển thị ADC thô. Dữ liệu quá 2 phút không phát cảnh báo. Ứng dụng
          không thay thế thiết bị báo khí gas.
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
