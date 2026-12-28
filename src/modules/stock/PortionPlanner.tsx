import { useState, useEffect } from 'react';
import { Alert, View, Text, TextInput, Pressable } from 'react-native';
import { Segment } from '../../ui/Segment';
import { useTheme } from '../../ui/theme';
import { day, dateLabel, money } from '../reports/model';
import { useStock, saveClosing } from './store';
import { dailyStock, measure, forecast, show } from './portions';

export function PortionPlanner() {
  const [date, setDate] = useState(() => day(Date.now()));
  useEffect(() => {
    const timer = setInterval(() => setDate(day(Date.now())), 15000);
    return () => clearInterval(timer);
  }, []);
  return <DailyPlanner key={date} today={date} />;
}
function DailyPlanner({ today }: { today: number }) {
  const { ui, color } = useTheme();
  const { days, history } = useStock();

  const saved = days.find((d) => d.at === today);
  const [mode, setMode] = useState<'close' | 'plan'>(days.length ? 'plan' : 'close');
  const [goal, setGoal] = useState<'count' | 'profit'>('count');
  const [count, setCount] = useState(String(saved?.bowls ?? ''));
  const [profit, setProfit] = useState(String(saved?.profit ?? ''));
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const bowls = /^[1-9]\d{0,5}$/.test(count) ? Number(count) : 0;
  const rows = dailyStock(history, today).map((i) => ({ i, r: measure(i, counts[i.key]) }));
  const ok =
    bowls &&
    (!profit || /^-?\d{1,12}$/.test(profit)) &&
    rows.every((x) => x.r) &&
    rows.some((x) => x.r?.used.gt(0)) &&
    !busy;
  const model = forecast(history, days, today);
  const amount = /^[1-9]\d{0,11}$/.test(target) ? Number(target) : 0;
  const n = goal === 'count' ? amount : model.target(amount);

  function field(label: string, value: string, change: (s: string) => void, hint: string) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={ui.muted}>{label}</Text>
        <TextInput
          style={ui.field}
          accessibilityLabel={label}
          value={value}
          editable={!busy}
          placeholder={hint}
          placeholderTextColor={color.muted}
          onChangeText={change}
          keyboardType={change === setProfit ? 'default' : 'decimal-pad'}
        />
      </View>
    );
  }
  async function save() {
    setBusy(true);
    try {
      await saveClosing(
        history,
        { at: today, bowls, profit: profit ? Number(profit) : undefined },
        counts,
      );
      setCounts({});
      setTarget(count);
      setGoal('count');
      setMode('plan');
    } catch (e) {
      Alert.alert('Không thể chốt ngày', e instanceof Error ? e.message : 'Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Segment
        items={[
          ['close', 'Chốt ngày'],
          ['plan', 'Dự tính'],
        ]}
        current={mode}
        select={setMode}
      />
      {mode === 'close' ? (
        <>
          <View style={ui.card}>
            <Text style={ui.body}>Kiểm kê · {dateLabel(today)}</Text>
            {field('Số bát đã phục vụ', count, setCount, 'Ví dụ 100')}
            {field('Lãi thực tế cả ngày (đ) · tùy chọn', profit, setProfit, 'Nhập số âm nếu lỗ')}
            <Text style={ui.muted}>
              Nhập nguyên liệu bằng nút +. Để trống tồn cuối nếu đã ghi đủ phiếu xuất. Nhập 0 nếu đã
              dùng hết.
            </Text>
          </View>
          {rows.map(({ i, r }) => (
            <View key={i.key} style={ui.card}>
              <Text style={ui.body}>
                {i.name} · {i.unit}
              </Text>
              <Text style={ui.muted}>
                Đầu ngày {show(i.opening)} · Nhập {show(i.received)} · Đã xuất {show(i.issued)}
              </Text>
              {field(
                'Tồn cuối · ' + i.name + ' (' + i.unit + ')',
                counts[i.key] ?? '',
                (text) => setCounts({ ...counts, [i.key]: text }),
                show(i.balance),
              )}
              {r ? (
                <>
                  <Text style={ui.muted}>
                    Đã dùng {show(r.used)} {i.unit} · Xuất thêm {show(r.extra)} {i.unit}
                  </Text>
                  {!!bowls && (
                    <Text style={[ui.body, { color: color.violet }]}>
                      {show(r.used.div(bowls))} {i.unit}/bát
                    </Text>
                  )}
                </>
              ) : (
                <Text style={ui.muted}>
                  Nhập từ 0 đến {show(i.balance)} {i.unit}.
                </Text>
              )}
            </View>
          ))}
          <Pressable
            style={[ui.primary, { opacity: ok ? 1 : 0.45 }]}
            disabled={!ok}
            onPress={() =>
              Alert.alert(
                'Xác nhận ' + bowls + ' bát',
                'Kho sẽ ghi xuất phần chênh lệch. Số bát và lãi thay thế số đã chốt hôm nay.',
                [
                  { text: 'Hủy', style: 'cancel' },
                  { text: 'Lưu', onPress: save },
                ],
              )
            }
          >
            <Text style={ui.primaryText}>{saved ? 'Cập nhật ngày' : 'Chốt ngày'}</Text>
          </Pressable>
        </>
      ) : (
        <View style={ui.card}>
          <Text style={ui.body}>Dự tính cho ngày {dateLabel(day(today, 1))}</Text>
          {!days.length ? (
            <Text style={ui.muted}>Chốt ít nhất một ngày để tính định lượng trung bình.</Text>
          ) : (
            <>
              <Text style={ui.muted}>
                {days.length} ngày · {model.bowls} bát
                {model.margin ? ' · Lãi ' + show(model.margin) + ' đ/bát' : ''}
              </Text>
              <Segment
                items={[
                  ['count', 'Số bát'],
                  ['profit', 'Lợi nhuận'],
                ]}
                current={goal}
                select={(g) => {
                  setGoal(g);
                  setTarget('');
                }}
              />
              {goal === 'profit' && !model.margin?.gt(0) ? (
                <Text style={ui.muted}>
                  Cần lãi bình quân dương từ các ngày đã nhập lãi thực tế.
                </Text>
              ) : (
                <>
                  {field(
                    goal === 'count' ? 'Số bát dự kiến' : 'Lãi mục tiêu (đ)',
                    target,
                    setTarget,
                    goal === 'count' ? '100' : '500000',
                  )}
                  {n && n <= 999999 ? (
                    <>
                      <Text style={ui.body}>
                        {n} bát
                        {model.margin
                          ? ' · Lãi dự kiến ' + money(model.margin.times(n).round().toNumber())
                          : ''}
                      </Text>
                      {model.plan(n).map((i) => (
                        <View key={i.key} style={{ gap: 4 }}>
                          <Text style={ui.body}>
                            {i.name} · {show(i.rate)} {i.unit}/bát
                          </Text>
                          <Text style={ui.muted}>
                            Cần {show(i.need)} {i.unit} · Mua thêm {show(i.buy)} {i.unit}
                          </Text>
                        </View>
                      ))}
                    </>
                  ) : (
                    !!target && (
                      <Text style={ui.muted}>Kiểm tra mục tiêu. Số bát phải từ 1 đến 999999.</Text>
                    )
                  )}
                </>
              )}
              <Text style={ui.muted}>
                Tổng lượng xuất chia tổng số bát đã chốt. Lãi bình quân chỉ tính các ngày có ghi
                lãi.
              </Text>
            </>
          )}
        </View>
      )}
    </>
  );
}
