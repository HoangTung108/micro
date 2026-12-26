import { Statistics } from './Statistics';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { Page } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { useStock, loadStock } from '../stock/store';

import { Chart } from './Chart';
import { Segment } from '../../ui/Segment';
import { loadCash, saveCash } from './cash';
import { day, dateLabel, money, recommendations, report, type Cash } from './model';
import { Purchases } from './Purchases';

const pages = [
  ['accounts', 'Sổ quỹ'],
  ['statistics', 'Thống kê'],
  ['shopping', 'Mua mai'],
] as const;
type Mode = (typeof pages)[number][0];
export function Reports({ initial, back }: { initial: Mode; back: () => void }) {
  const { ui, color } = useTheme();
  const { history, stock, status } = useStock();
  const [mode, setMode] = useState<Mode>(initial);
  const [span, setSpan] = useState(7);
  const [now, setNow] = useState(Date.now);
  const [focus, setFocus] = useState<number>();
  const [cash, setCash] = useState<Cash[]>();
  const [kind, setKind] = useState<Cash['kind']>('income');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    loadCash()
      .then((items) => {
        if (active) setCash(items);
      })
      .catch(() => {
        if (active) setError('Không đọc được sổ quỹ.');
      });
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [reload]);
  useEffect(() => setNow(Date.now()), [history]);
  const summary = useMemo(() => report(history, cash ?? [], now, span), [history, cash, now, span]);
  const selected = summary.days.find((d) => d.at === focus) ?? summary.days[span - 1];
  const shopping = useMemo(() => recommendations(history, stock, now), [history, stock, now]);
  const valid = /^[1-9]\d{0,11}$/.test(amount) && !!note.trim();
  async function commit(remove?: string) {
    if (!cash || busy || (!remove && !valid)) return;
    Keyboard.dismiss();
    setBusy(true);
    setError('');
    const at = Date.now();
    const next = remove
      ? cash.filter((c) => c.id !== remove)
      : [{ kind, at, amount: Number(amount), note: note.trim(), id: String(at) }, ...cash];
    try {
      await saveCash(next);
      setCash(next);
      if (!remove) {
        setNow(at);
        setFocus(undefined);
        setAmount('');
        setNote('');
      }
    } catch {
      setError('Không lưu được thay đổi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  if (mode === 'statistics' && status === 'ready')
    return (
      <Statistics
        history={history}
        now={now}
        back={back}
        accounts={() => setMode('accounts')}
        shopping={() => setMode('shopping')}
      />
    );
  const input = ui.field;
  return (
    <Page
      title={mode === 'shopping' ? 'Mua ngày mai' : mode === 'accounts' ? 'Sổ thu chi' : 'Thống kê'}
      back={back}
      lead={<Segment items={pages} current={mode} select={setMode} />}
    >
      <View style={{ gap: 14 }}>
        {!!error && <Text style={{ color: color.pink }}>{error}</Text>}
        {status === 'error' || (!cash && error) ? (
          <Pressable
            onPress={() => {
              setError('');
              setReload((n) => n + 1);
              void loadStock();
            }}
          >
            <Text style={ui.link}>Không tải được dữ liệu. Thử lại</Text>
          </Pressable>
        ) : status !== 'ready' || !cash ? (
          <Text style={ui.muted}>Đang mở sổ…</Text>
        ) : mode === 'shopping' ? (
          <Purchases items={shopping} now={now} />
        ) : (
          <>
            <Segment
              items={[
                [7, '7 ngày'],
                [14, '14 ngày'],
                [30, '30 ngày'],
              ]}
              current={span}
              select={(n) => {
                setSpan(n);
                setFocus(undefined);
              }}
            />
            <View style={ui.card}>
              <Text style={ui.muted}>
                Chênh lệch thu chi · {dateLabel(summary.days[0].at)} – {dateLabel(day(now))}
              </Text>
              <Text style={[ui.title, { fontSize: 30, marginBottom: 0 }]}>{money(summary.net)}</Text>
              <View style={[ui.between, { flexWrap: 'wrap' }]}>
                <Text style={ui.link}>Thu {money(summary.income)}</Text>
                <Text style={[ui.body, { color: color.orange }]}>Chi {money(summary.expense)}</Text>
              </View>
              {!!summary.missing && (
                <Text style={ui.muted}>
                  {summary.missing} lần nhập chưa ghi tiền. Bổ sung ở chi tiết ngày trong Thống kê.
                </Text>
              )}
            </View>
            {mode === 'accounts' && (
              <View style={ui.card}>
                <Text style={ui.body}>Ghi sổ hôm nay</Text>
                <Segment
                  items={[
                    ['income', 'Thu'],
                    ['expense', 'Chi khác'],
                  ]}
                  current={kind}
                  select={setKind}
                />
                <TextInput
                  style={input}
                  editable={!busy}
                  placeholderTextColor={color.muted}
                  accessibilityLabel="Nội dung"
                  placeholder={kind === 'income' ? 'Ví dụ bán cơm trưa' : 'Ví dụ tiền điện'}
                  value={note}
                  onChangeText={setNote}
                />
                <TextInput
                  style={input}
                  editable={!busy}
                  keyboardType="number-pad"
                  placeholderTextColor={color.muted}
                  accessibilityLabel="Số tiền"
                  placeholder="Số tiền (đ)"
                  value={amount}
                  onChangeText={setAmount}
                />
                <Text style={ui.muted}>
                  Tiền đã trả khi nhập kho tự ghi vào sổ. Xuất nguyên liệu không tự tạo khoản thu.
                </Text>
                <Pressable
                  disabled={busy || !valid}
                  onPress={() => commit()}
                  style={[ui.primary, { opacity: busy || !valid ? 0.5 : 1 }]}
                >
                  <Text style={ui.primaryText}>
                    {busy ? 'Đang lưu…' : kind === 'income' ? 'Ghi thu' : 'Ghi chi'}
                  </Text>
                </Pressable>
              </View>
            )}
            <Chart days={summary.days} selected={selected} select={(d) => setFocus(d.at)} />
            <Text style={ui.heading}>Chi tiết ngày {dateLabel(selected.at)}</Text>
            <>
              {!selected.entries.length && <Text style={ui.muted}>Chưa có khoản thu chi.</Text>}
              {selected.entries.map((entry) => (
                <View key={entry.id} style={ui.card}>
                  <View style={ui.between}>
                    <Text style={[ui.body, { flex: 1 }]}>{entry.note}</Text>
                    <Text style={{ color: entry.kind === 'income' ? color.blue : color.orange }}>
                      {entry.kind === 'income' ? '+' : '−'}
                      {money(entry.amount)}
                    </Text>
                  </View>
                  {!entry.id.startsWith('stock-') && (
                    <Pressable
                      disabled={busy}
                      onPress={() =>
                        Alert.alert('Xóa khoản này?', entry.note, [
                          { text: 'Hủy' },
                          { text: 'Xóa', style: 'destructive', onPress: () => commit(entry.id) },
                        ])
                      }
                    >
                      <Text style={{ color: color.pink }}>Xóa khoản</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </>
          </>
        )}
      </View>
    </Page>
  );
}
