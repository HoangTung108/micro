import { useEffect, useState } from 'react';
import { Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../ui/theme';
import { useVoiceSearch } from '../../useVoiceSearch';
import { parseProduct, type Product } from '../intake/product';
import { useStock, loadStock, recordStock } from './store';
import { preview, total, type Direction } from './ledger';

export function StockPanel({
  initialDirection = 'in',
  byPortion = false,
}: {
  initialDirection?: Direction;
  byPortion?: boolean;
}) {
  const [direction, setDirection] = useState(initialDirection);
  const [count, setCount] = useState('1');
  const { stock, history, status } = useStock();
  const ready = status === 'ready';
  const example = byPortion ? 'Hai trăm gam gạo' : 'Hai ký gạo';
  const action = direction === 'in' ? 'Nhập kho' : 'Xuất kho';
  const { ui, color } = useTheme();
  const voice = useVoiceSearch();
  const [edited, edit] = useState<Product>();

  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const locked = saving || voice.listening || voice.pending;
  useEffect(() => {
    if (voice.query) edit(undefined);
  }, [voice.query]);
  const row = edited ?? parseProduct(voice.query);
  const result = preview(stock, row, direction, count);
  const mismatch =
    direction === 'in' ? /^xuất /i.test(voice.query.trim()) : /^(nhập|thêm) /i.test(voice.query.trim());
  const problem = mismatch ? 'Chọn đúng thao tác nhập hoặc xuất theo câu vừa đọc.' : result.error;
  function change(text: string) {
    edit(undefined);
    voice.edit(text);
    setMessage('');
  }
  async function save() {
    if (locked || !ready || problem) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      await recordStock(row, direction, count);
      change('');
      setCount('1');
      setMessage(action + ' thành công.');
    } catch {
      setMessage('Không lưu được. Hãy thử lại.');
    } finally {
      setSaving(false);
    }
  }
  function field(key: keyof Product, label: string, hint: string) {
    return (
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={ui.muted}>{label}</Text>
        <TextInput
          style={[
            ui.body,
            {
              backgroundColor: color.background,
              borderRadius: 13,
              paddingHorizontal: 12,
              minHeight: 46,
            },
          ]}
          editable={!locked}
          accessibilityLabel={label}
          placeholder={hint}
          placeholderTextColor={color.muted}
          value={row[key]}
          keyboardType={key === 'amount' ? 'decimal-pad' : 'default'}
          onChangeText={(text) => {
            edit({ ...row, [key]: text });
            setMessage('');
          }}
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={[ui.row, { padding: 5, backgroundColor: color.panel, borderRadius: 25 }]}>
        {(['in', 'out'] as const).map((mode) => (
          <Pressable
            key={mode}
            disabled={locked}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === direction }}
            onPress={() => {
              setDirection(mode);
              setMessage('');
            }}
            style={[
              ui.row,
              {
                flex: 1,
                justifyContent: 'center',
                paddingVertical: 12,
                borderRadius: 22,
                backgroundColor: mode === direction ? color.blue : 'transparent',
              },
            ]}
          >
            <Ionicons
              name={mode === 'in' ? 'arrow-down-circle' : 'arrow-up-circle'}
              color={mode === direction ? color.background : color.muted}
              size={20}
            />
            <Text style={[ui.body, { color: mode === direction ? color.background : color.muted }]}>
              {mode === 'in' ? 'Nhập kho' : 'Xuất kho'}
            </Text>
          </Pressable>
        ))}
      </View>
      {status === 'error' && (
        <Pressable onPress={loadStock}>
          <Text style={ui.link}>Không đọc được kho. Thử lại</Text>
        </Pressable>
      )}
      {status === 'loading' && <Text style={ui.muted}>Đang mở kho…</Text>}
      {direction === 'out' && ready && (
        <View style={{ gap: 8 }}>
          <Text style={ui.muted}>
            {stock.length
              ? 'Chọn nguyên liệu hoặc đọc số lượng cần xuất'
              : 'Kho đang trống. Hãy nhập nguyên liệu trước.'}
          </Text>
          <View style={[ui.row, { flexWrap: 'wrap' }]}>
            {stock.map((item) => (
              <Pressable
                key={item.key}
                disabled={locked}
                style={{ backgroundColor: color.panel, padding: 12, borderRadius: 18 }}
                onPress={() => {
                  voice.edit('');
                  edit({ name: item.name, unit: item.unit, amount: '' });
                  setMessage('');
                }}
              >
                <Text style={ui.link}>
                  {item.name} · {item.amount} {item.unit}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <View style={ui.card}>
        <Text style={ui.body}>{byPortion ? 'Lượng mỗi phần' : 'Số lượng'} + đơn vị + nguyên liệu</Text>
        <View style={[ui.between, { flexWrap: 'wrap' }]}>
          <Text style={ui.muted}>“{example}”</Text>
          <Pressable
            disabled={locked}
            hitSlop={8}
            accessibilityRole="button"
            onPress={() => change(example)}
          >
            <Text style={ui.link}>Dùng mẫu</Text>
          </Pressable>
        </View>
        <TextInput
          style={[
            ui.body,
            {
              backgroundColor: color.background,
              padding: 14,
              borderRadius: 16,
              minHeight: 72,
              textAlignVertical: 'top',
            },
          ]}
          multiline
          accessibilityLabel="Nội dung nhận dạng"
          editable={!locked}
          value={voice.query}
          onChangeText={change}
          placeholderTextColor={color.muted}
          placeholder="Nói hoặc gõ một nguyên liệu…"
        />
        <Pressable
          accessibilityRole="button"
          disabled={voice.pending || saving}
          style={[
            ui.row,
            {
              backgroundColor: voice.listening ? '#BA243B' : '#0666CF',
              borderRadius: 26,
              minHeight: 50,
              justifyContent: 'center',
            },
          ]}
          onPress={() => {
            if (!voice.listening) {
              setMessage('');
            }
            void voice.toggle();
          }}
        >
          <Ionicons name={voice.listening ? 'stop' : 'mic'} size={22} color="white" />
          <Text style={[ui.body, { color: 'white' }]}>
            {voice.pending
              ? 'Đang mở mic…'
              : voice.listening
                ? 'Đang nghe · Dừng'
                : 'Đọc bằng giọng nói'}
          </Text>
        </Pressable>
        {!!voice.error && <Text style={[ui.muted, { color: color.pink }]}>{voice.error}</Text>}
      </View>
      <View style={ui.card}>
        <View style={ui.between}>
          <Text style={ui.body}>Kiểm tra trước khi lưu</Text>
          <Pressable disabled={locked} onPress={() => change('')} hitSlop={8}>
            <Text style={ui.link}>Xóa</Text>
          </Pressable>
        </View>
        <View style={ui.row}>
          {field('amount', byPortion ? 'Lượng mỗi phần' : 'Số lượng', '2')}
          {field('unit', 'Đơn vị', 'kg')}
        </View>
        {field('name', 'Tên nguyên liệu', 'Gạo')}
        {byPortion && (
          <>
            <Text style={ui.muted}>Số phần</Text>
            <TextInput
              style={[ui.body, { backgroundColor: color.background, borderRadius: 13, padding: 12 }]}
              accessibilityLabel="Số phần"
              editable={!locked}
              keyboardType="number-pad"
              value={count}
              onChangeText={setCount}
            />
          </>
        )}
        {ready && !problem && result.product && (
          <View style={{ gap: 5 }}>
            <Text style={ui.body}>
              {action} · {result.amount} {result.product.unit}
            </Text>
            <Text style={ui.muted}>
              Tồn sau giao dịch · {result.remaining} {result.product.unit}
            </Text>
          </View>
        )}
        {!!problem && !!(voice.query || edited) && !locked && <Text style={ui.muted}>{problem}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!!problem || locked || !ready}
          onPress={save}
          style={{
            padding: 14,
            borderRadius: 24,
            alignItems: 'center',
            backgroundColor: problem || locked || !ready ? color.background : '#0666CF',
          }}
        >
          <Text style={[ui.body, { color: problem || locked || !ready ? color.muted : 'white' }]}>
            {saving ? 'Đang lưu…' : 'Xác nhận ' + action.toLowerCase()}
          </Text>
        </Pressable>
        {!!message && (
          <Text accessibilityLiveRegion="polite" style={ui.muted}>
            {message}
          </Text>
        )}
      </View>
      <Text style={ui.heading}>Tồn kho ({stock.length})</Text>
      {ready && !stock.length && <Text style={ui.muted}>Chưa có nguyên liệu trong kho.</Text>}
      {stock.map((item) => (
        <View key={item.key} style={[ui.card, ui.between]}>
          <Text style={[ui.body, { flex: 1 }]}>{item.name}</Text>
          <Text style={ui.link}>
            {item.amount} {item.unit}
          </Text>
        </View>
      ))}
      {!!history.length && (
        <View style={ui.card}>
          <Text style={ui.body}>Giao dịch gần đây</Text>
          {history.slice(0, 10).map((item) => (
            <View key={item.id} style={ui.between}>
              <View style={{ flex: 1 }}>
                <Text style={ui.body}>{item.name}</Text>
                {item.portions > 1 && (
                  <Text style={ui.muted}>
                    {item.amount} {item.unit} × {item.portions} phần
                  </Text>
                )}
              </View>
              <Text style={[ui.body, { color: item.direction === 'in' ? color.green : color.orange }]}>
                {item.direction === 'in' ? '+' : '−'}
                {total(item, item.portions).toFixed().replace('.', ',')} {item.unit}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
