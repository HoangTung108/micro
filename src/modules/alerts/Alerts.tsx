import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { sensors, reading, names, levels, type Sensor } from '../../../server/src/model';
import type { useMonitor } from './useMonitor';
import { subscribe } from './service';

const icons = { temperature: 'thermometer', humidity: 'water', gas: 'cloud' } as const;
function Gauge({ id, item }: { id: Sensor; item: ReturnType<typeof reading> }) {
  const { color, ui, palette } = useTheme();
  const tint = item ? palette[item.level] : color.muted;
  return (
    <View style={ui.card}>
      <View style={[ui.between, { flexWrap: 'wrap' }]}>
        <View style={ui.row}>
          <Ionicons name={icons[id]} color={tint} size={22} />
          <Text style={ui.body}>{names[id]}</Text>
        </View>
        <Text style={{ color: tint, fontWeight: '600' }}>
          {item ? levels[item.level] : 'Chưa xác định'}
        </Text>
      </View>
      <View style={ui.between}>
        <Text style={[s.value, { color: color.text }]}>{item ? item.value + ' ' + item.unit : '—'}</Text>
        {item && <Text style={ui.muted}>{new Date(item.at).toLocaleTimeString('vi-VN')}</Text>}
      </View>
      <View
        style={[s.track, { backgroundColor: color.divider }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={names[id]}
        accessibilityValue={
          item
            ? {
                min: item.min,
                now: item.value,
                max: item.max,
                text: item.value + ' ' + item.unit + ', ' + levels[item.level],
              }
            : { text: 'Không có dữ liệu' }
        }
      >
        {item?.bands.map((band, i) => {
          const start = i === 0 ? item.min : item.bands[i - 1].until;
          return (
            <View
              key={i}
              style={{
                flex: (band.until - start) / (item.max - item.min),
                backgroundColor: ['#35C96F', '#FFDA24', '#FF4747'][band.level],
              }}
            />
          );
        })}
        {item && <View style={[s.marker, { left: `${item.ratio * 100}%` as const }]} />}
      </View>
      {item ? (
        <View style={{ gap: 5 }}>
          {item.bands.map((band, i) => (
            <View key={i} style={ui.between}>
              <Text style={{ color: palette[band.level] }}>{levels[band.level]}</Text>
              <Text style={ui.muted}>
                {i ? item.bands[i - 1].until : item.min} – {i === item.bands.length - 1 ? '' : '< '}
                {band.until} {item.unit}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={ui.muted}>Chưa có số đo hợp lệ trong 2 phút qua.</Text>
      )}
    </View>
  );
}
export function Alerts({ monitor, back }: { monitor: ReturnType<typeof useMonitor>; back: () => void }) {
  const { ui, color } = useTheme();
  const { raw, now, status, refresh } = monitor;
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function enable() {
    setBusy(true);
    try {
      setMessage(await subscribe());
    } catch {
      setMessage('Không đăng ký được. Kiểm tra kết nối và quyền thông báo.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      title="Cảnh báo"
      top={
        <View style={ui.between}>
          <Pressable onPress={back} hitSlop={10} accessibilityLabel="Quay lại">
            <Ionicons name="chevron-back" color={color.blue} size={26} />
          </Pressable>
          <Text style={[ui.muted, { flexShrink: 1 }]}>{status}</Text>
          <Pressable accessibilityLabel="Kết nối lại" hitSlop={10} onPress={refresh}>
            <Ionicons name="refresh" size={22} color={color.blue} />
          </Pressable>
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        <Pressable
          accessibilityRole="button"
          onPress={enable}
          disabled={busy}
          style={[ui.row, s.button, { backgroundColor: color.panel }]}
        >
          <Ionicons name="notifications" color={color.blue} size={19} />
          <Text style={ui.link}>{busy ? 'Đang đăng ký…' : 'Bật thông báo đẩy'}</Text>
        </Pressable>
        {!!message && <Text style={ui.muted}>{message}</Text>}
        {sensors.map((id) => (
          <Gauge key={id} id={id} item={reading(raw, id, now)} />
        ))}
        <Text style={ui.muted}>
          Thang đo do máy chủ cung cấp. Thông báo có thể đến chậm hoặc bị gián đoạn. Ứng dụng không thay
          thế thiết bị báo khí gas.
        </Text>
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  value: { fontSize: 28, fontWeight: '700', color: 'white' },
  track: {
    height: 10,

    borderRadius: 6,
    flexDirection: 'row',
    marginVertical: 6,
    marginHorizontal: 6,
  },
  marker: {
    position: 'absolute',
    width: 6,
    height: 22,
    top: -6,
    marginLeft: -3,
    borderRadius: 4,
    backgroundColor: 'white',
    borderColor: 'black',
    borderWidth: 1,
  },
  button: { borderRadius: 25, padding: 14, justifyContent: 'center' },
});
