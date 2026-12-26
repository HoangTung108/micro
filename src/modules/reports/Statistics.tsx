import { Header, CircleButton } from '../../ui/Page';
import { Segment } from '../../ui/Segment';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../ui/theme';
import { StockScreen } from '../stock';
import { total, type Movement } from '../stock/ledger';
import { dateLabel } from './model';
import { Payment } from './Payment';
import { ranges, series, periodLabel, type Range } from './series';

type Props = {
  history: Movement[];
  now: number;
  back: () => void;
  accounts: () => void;
  shopping: () => void;
};
export function Statistics({ history, now, back, accounts, shopping }: Props) {
  const { ui, color } = useTheme();
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<Range>('week');
  const [index, pick] = useState<number>();
  const [all, expand] = useState(false);
  const [adding, add] = useState(false);
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const { bins, avg, ceiling, dates, trend, rows } = useMemo(
    () => series(history, now, range),
    [history, now, range],
  );
  const selected = index === undefined ? undefined : bins[index];
  const entries = selected?.rows ?? rows;
  const receipts = entries.filter((row) => row.direction === 'in').length;
  const base = color.base;
  const shade = color.group;
  const orange = color.chart;
  const height = Math.max(210, Math.min(300, width * 0.82));
  const position = (width * ((index ?? 0) + 0.5)) / bins.length;
  const bubble = Math.min(width + 38, Math.max(176, 180 * fontScale));
  const choose = (x: number) => {
    if (width > 0) {
      pick(Math.max(0, Math.min(bins.length - 1, Math.floor((x / width) * bins.length))));
      expand(false);
    }
  };
  const showTotal = !!selected || range === 'day';
  const display = selected ? selected.rows.length : avg;
  const unit = showTotal ? 'lượt' : range === 'half' || range === 'year' ? 'lượt/tháng' : 'lượt/ngày';

  const trendText =
    trend === null
      ? 'Chưa đủ dữ liệu'
      : trend === 0
        ? 'Không đổi'
        : (trend > 0 ? 'Tăng ' : 'Giảm ') + Math.abs(trend) + '%';
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: base,
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <Header
        title="Giao dịch kho"
        back={back}
        right={<CircleButton icon="add" label="Thêm giao dịch kho" onPress={() => add(true)} />}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          backgroundColor: shade,
          flexGrow: 1,
          paddingBottom: insets.bottom + 110,
        }}
      >
        <View
          style={{ backgroundColor: base, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16 }}
        >
          <Segment
            compact
            items={ranges}
            current={range}
            select={(key) => {
              setRange(key);
              pick(undefined);
              expand(false);
            }}
          />
          <Pressable
            onPress={() => pick(undefined)}
            disabled={!selected}
            style={{ minHeight: 100, justifyContent: 'center', paddingVertical: 4 }}
          >
            <View
              style={
                selected
                  ? {
                      backgroundColor: shade,
                      borderRadius: 14,
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      width: bubble,
                      marginLeft: Math.max(0, Math.min(width + 38 - bubble, position - bubble / 2)),
                    }
                  : undefined
              }
            >
              <Text style={ui.caption}>{showTotal ? 'TỔNG CỘNG' : 'TRUNG BÌNH'}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 7 }}>
                <Text
                  style={{
                    color: color.text,
                    fontSize: 34,
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {display.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}
                </Text>
                <Text style={[ui.muted, { fontSize: 17, fontWeight: '600' }]}>{unit}</Text>
              </View>
              <Text style={[ui.muted, { fontWeight: '600' }]}>
                {selected ? periodLabel(selected.at, range) : dates}
              </Text>
            </View>
          </Pressable>
          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            <View
              style={{ flex: 1, height: height + 24 }}
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Số giao dịch kho"
              accessibilityValue={{
                text:
                  (selected ? periodLabel(selected.at, range) : dates) +
                  ' ' +
                  display.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) +
                  ' ' +
                  unit,
              }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) =>
                pick(
                  Math.max(
                    0,
                    Math.min(
                      bins.length - 1,
                      (index ?? bins.length - 1) + (e.nativeEvent.actionName === 'increment' ? 1 : -1),
                    ),
                  ),
                )
              }
              onStartShouldSetResponder={() => true}
              onResponderGrant={(e) => choose(e.nativeEvent.locationX)}
              onResponderMove={(e) => choose(e.nativeEvent.locationX)}
            >
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
                {[0, 0.5, 1].map((f) => (
                  <View
                    key={f}
                    style={{
                      position: 'absolute',
                      top: height * f,
                      left: 0,
                      right: 0,
                      height: StyleSheet.hairlineWidth,
                      backgroundColor: color.divider,
                    }}
                  />
                ))}
                {bins.map((b, i) => (
                  <View
                    key={b.at}
                    style={{ flex: 1, alignItems: 'center', height, justifyContent: 'flex-end' }}
                  >
                    {!!b.label && (
                      <>
                        <View
                          style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            bottom: -20,
                            width: 1,
                            justifyContent: 'space-between',
                          }}
                        >
                          {Array.from({ length: Math.floor(height / 5) }, (_, n) => (
                            <View
                              key={n}
                              style={{
                                width: StyleSheet.hairlineWidth,
                                height: 2.5,
                                backgroundColor: color.divider,
                              }}
                            />
                          ))}
                        </View>
                        <Text
                          numberOfLines={1}
                          style={{
                            position: 'absolute',
                            top: height + 6,
                            left: 2,
                            width: 39,
                            color: color.muted,
                            fontSize: 12,
                          }}
                        >
                          {b.label}
                        </Text>
                      </>
                    )}
                    {i === index && (
                      <View
                        style={{
                          position: 'absolute',
                          top: -7,
                          bottom: 0,
                          width: 1,
                          backgroundColor: color.muted,
                        }}
                      />
                    )}
                    {!!b.rows.length && (
                      <View
                        style={{
                          height: Math.max(2, (height * b.rows.length) / ceiling),
                          width: bins.length > 12 ? '56%' : '66%',
                          backgroundColor: orange,
                          borderTopLeftRadius: 2,
                          borderTopRightRadius: 2,
                        }}
                      />
                    )}
                  </View>
                ))}
                {!rows.length && !selected && (
                  <Text
                    style={[
                      ui.muted,
                      {
                        position: 'absolute',
                        alignSelf: 'center',
                        width: '100%',
                        textAlign: 'center',
                        backgroundColor: base,
                        padding: 8,
                      },
                    ]}
                  >
                    Chưa có giao dịch trong kỳ
                  </Text>
                )}
              </View>
            </View>
            <View
              style={{
                minWidth: 40,
                paddingLeft: 5,
                height: height + 16,
                marginTop: -8,
                justifyContent: 'space-between',
              }}
            >
              {[ceiling, ceiling / 2, 0].map((n) => (
                <Text key={n} style={{ color: color.muted, fontSize: 13 }}>
                  {n.toLocaleString('vi-VN')}
                </Text>
              ))}
            </View>
          </View>
          <Pressable
            onPress={() => pick(undefined)}
            style={[
              ui.between,
              {
                marginTop: 25,
                borderRadius: 30,
                borderWidth: 1,
                borderColor: selected ? shade : color.divider,
                backgroundColor: selected ? shade : base,
                paddingHorizontal: 16,
                minHeight: 54,
              },
            ]}
          >
            <Text style={ui.muted}>So với kỳ trước</Text>
            <Text style={[ui.body, { fontSize: 15, fontWeight: '600', flexShrink: 1 }]}>
              {trendText}
            </Text>
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: 16, paddingTop: 28, gap: 14 }}>
          <View style={ui.between}>
            <Text style={ui.heading}>Nổi bật</Text>
            <Pressable
              hitSlop={8}
              onPress={() => {
                if (selected) {
                  pick(undefined);
                  expand(true);
                } else expand(!all);
              }}
            >
              <Text style={ui.link}>{all ? 'Thu gọn' : 'Xem tất cả'}</Text>
            </Pressable>
          </View>
          <View style={ui.card}>
            <View style={ui.row}>
              <Ionicons name="cube" size={19} color={orange} />
              <Text style={[ui.body, { color: color.orange }]}>
                {selected ? periodLabel(selected.at, range) : 'Nhập và xuất kho'}
              </Text>
            </View>
            <Text style={[ui.body, { fontWeight: '600' }]}>
              {entries.length} giao dịch {selected ? 'được chọn' : 'trong kỳ'}
            </Text>
            <View
              style={[
                ui.row,
                { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.divider, paddingTop: 12 },
              ]}
            >
              {[receipts, entries.length - receipts].map((count, i) => (
                <View key={i} style={{ flex: 1 }}>
                  <Text style={ui.muted}>{i ? 'Xuất kho' : 'Nhập kho'}</Text>
                  <Text
                    style={{ fontSize: 28, fontWeight: '600', color: i ? color.muted : color.orange }}
                  >
                    {count}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View style={[ui.between, { paddingHorizontal: 10 }]}>
            <Pressable onPress={accounts}>
              <Text style={ui.link}>Sổ thu chi</Text>
            </Pressable>
            <Pressable onPress={shopping}>
              <Text style={ui.link}>Mua ngày mai</Text>
            </Pressable>
          </View>
          {entries.slice(0, all || selected ? entries.length : 5).map((m) => (
            <View key={m.id} style={ui.card}>
              <View style={ui.between}>
                <Text style={[ui.body, { flex: 1 }]}>{m.name}</Text>
                <Text style={ui.link}>
                  {m.direction === 'in' ? '+' : '−'}
                  {total(m, m.portions).toFixed().replace('.', ',')} {m.unit}
                </Text>
              </View>
              <Text style={ui.muted}>
                {m.direction === 'in' ? 'Nhập' : 'Xuất'} · {dateLabel(m.at!)}
              </Text>
              {m.direction === 'in' && <Payment receipt={m} />}
            </View>
          ))}
        </View>
      </ScrollView>
      <Modal visible={adding} animationType="slide" onRequestClose={() => add(false)}>
        <View style={{ flex: 1, backgroundColor: color.background }}>
          <StockScreen id="inventory" back={() => add(false)} />
        </View>
      </Modal>
    </View>
  );
}
