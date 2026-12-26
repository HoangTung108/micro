import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../../ui/theme';
import { dateLabel, money, type Daily } from './model';

export function Chart({
  days,
  selected,
  select,
}: {
  days: Daily[];
  selected: Daily;
  select: (day: Daily) => void;
}) {
  const { ui, color } = useTheme();
  const pairs = days.map((d) => [d.income, d.expense]);
  const max = Math.max(1, ...pairs.flat());
  const power = 10 ** Math.floor(Math.log10(max));
  const ceiling = Math.ceil(max / (2 * power)) * 2 * power;
  const labels = ['Thu', 'Chi'];
  const colors = [color.blue, color.orange];
  const format = (v: number) => money(v);
  const values = pairs[days.indexOf(selected)];
  return (
    <View style={ui.card}>
      <View style={ui.between}>
        <Text style={ui.body}>Dòng tiền</Text>
        <Text style={ui.muted}>{dateLabel(selected.at)}</Text>
      </View>
      <View style={ui.row}>
        {labels.map((label, i) => (
          <View key={label} style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors[i], fontWeight: '600' }}>● {label}</Text>
            <Text style={[ui.body, { fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] }]}>
              {format(values[i])}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 10, marginBottom: 6, flexDirection: 'row', gap: 6 }}>
        <View style={{ flex: 1 }}>
          <View style={{ height: 158, flexDirection: 'row' }}>
            {[0, 1, 2, 3, 4].map((n) => (
              <View
                key={n}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: n * 39.5,
                  borderTopWidth: 1,
                  borderColor: color.divider,
                  borderStyle: n === 4 ? 'solid' : 'dashed',
                }}
              />
            ))}
            {days.map((d, i) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  dateLabel(d.at) +
                  ', ' +
                  labels[0] +
                  ' ' +
                  format(pairs[i][0]) +
                  ', ' +
                  labels[1] +
                  ' ' +
                  format(pairs[i][1])
                }
                accessibilityState={{ selected: d === selected }}
                key={d.at}
                onPress={() => select(d)}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  gap: 1,
                  backgroundColor: d === selected ? color.blue + '20' : 'transparent',
                  borderRadius: 5,
                }}
              >
                {pairs[i].map((value, j) => (
                  <View
                    key={j}
                    style={{
                      width: '37%',
                      maxWidth: 14,
                      height: value ? Math.max(2, (value / ceiling) * 158) : 0,
                      backgroundColor: colors[j],
                      borderTopLeftRadius: 4,
                      borderTopRightRadius: 4,
                      opacity: d === selected ? 1 : 0.65,
                    }}
                  />
                ))}
              </Pressable>
            ))}
          </View>
          <View style={[ui.between, { marginTop: 9 }]}>
            {[0, Math.floor(days.length / 3), Math.floor((days.length * 2) / 3), days.length - 1].map(
              (i) => (
                <Text key={i} style={[ui.muted, { fontSize: 12 }]}>
                  {dateLabel(days[i].at)}
                </Text>
              ),
            )}
          </View>
        </View>
        <View style={{ height: 172, marginTop: -7, justifyContent: 'space-between' }}>
          {[1, 0.5, 0].map((f) => (
            <Text key={f} style={[ui.muted, { fontSize: 11 }]}>
              {(ceiling * f).toLocaleString('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })}
            </Text>
          ))}
        </View>
      </View>
      <Text style={ui.muted}>
        {pairs.some((pair) => pair.some(Boolean))
          ? 'Chạm vào cột để xem chi tiết ngày.'
          : 'Chưa có số liệu trong kỳ này.'}
      </Text>
    </View>
  );
}
