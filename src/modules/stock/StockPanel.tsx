import { PortionPlanner } from './PortionPlanner';
import { Segment } from '../../ui/Segment';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme } from '../../ui/theme';
import { useVoiceSearch } from '../../useVoiceSearch';
import { parseProduct, productPhrases, type Product } from '../intake/product';
import { useStock, loadStock, recordStockBatch, deleteStockItem } from './store';
import { preview, total, type Balance, type Direction } from './ledger';
import { SwipeStockRow } from './SwipeStockRow';

const waveform = [0.35, 0.65, 1, 0.78, 0.46, 0.68, 0.28];

export function StockPanel({
  initialDirection = 'in',
  byPortion = false,
  adding = false,
  closeAdding = () => undefined,
}: {
  initialDirection?: Direction;
  byPortion?: boolean;
  adding?: boolean;
  closeAdding?: () => void;
}) {
  const [direction, setDirection] = useState(initialDirection);
  const [paid, setPaid] = useState('');
  const [count, setCount] = useState('1');
  const { stock, history, status } = useStock();
  const ready = status === 'ready';
  const example = byPortion ? 'Hai trăm gam gạo' : 'Hai ký gạo';
  const action = direction === 'in' ? 'Nhập kho' : 'Xuất kho';
  const { ui, color } = useTheme();
  const inset = useSafeAreaInsets();
  const voice = useVoiceSearch(adding, true);
  const [edited, edit] = useState<Product>();

  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [openRow, setOpenRow] = useState<string>();

  function confirmDelete(item: Balance) {
    Alert.alert(
      `Xóa ${item.name}?`,
      'Tồn kho, lịch sử nhập xuất và số tiền gắn với nguyên liệu này sẽ bị xóa khỏi cả Nguyên liệu và Định lượng.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: () => {
            void deleteStockItem(item.key).then(
              () => setOpenRow((current) => current === item.key ? undefined : current),
              () => Alert.alert('Không xóa được', 'Hãy thử lại.'),
            );
          },
        },
      ],
    );
  }

  const locked = saving || voice.listening || voice.pending;
  useEffect(() => {
    if (voice.query) edit(undefined);
  }, [voice.query]);
  const phrases = productPhrases(voice.query);
  const batch = phrases.length > 1;
  const row = edited ?? parseProduct(phrases[0] ?? '');
  const rows = batch ? phrases.map(parseProduct) : [row];
  const result = preview(stock, row, direction, count);
  const mismatch = phrases.some((phrase) =>
    direction === 'in' ? /^xuất\b/i.test(phrase) : /^(nhập|thêm)\b/i.test(phrase),
  );
  const invalidIndex = batch
    ? rows.findIndex((item) => preview(stock, item, direction, count).error)
    : -1;
  const problem =
    !batch && paid && !/^\d{1,12}$/.test(paid)
      ? 'Nhập số tiền bằng đồng, chỉ dùng chữ số.'
      : mismatch
        ? 'Chọn đúng thao tác nhập hoặc xuất theo câu vừa đọc.'
        : batch
          ? invalidIndex >= 0
            ? `Mục ${invalidIndex + 1}: ${preview(stock, rows[invalidIndex], direction, count).error}`
            : undefined
          : result.error;
  function change(text: string) {
    setPaid('');
    edit(undefined);
    voice.edit(text);
    setMessage('');
  }
  async function save() {
    if (locked || !ready || problem) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      await recordStockBatch(
        rows,
        direction,
        count,
        !batch && direction === 'in' && paid !== '' ? Number(paid) : undefined,
      );
      change('');
      setCount('1');
      setMessage(action + ' thành công.');
      closeAdding();
    } catch (error) {
      setMessage(error instanceof Error && error.message.startsWith('Mục ')
        ? error.message
        : 'Không lưu được. Hãy thử lại.');
    } finally {
      setSaving(false);
    }
  }
  function field(key: keyof Product, label: string, hint: string) {
    return (
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={ui.muted}>{label}</Text>
        <TextInput
          style={ui.field}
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
      <View style={[ui.card, styles.summary]}>
        <View>
          <Text style={ui.caption}>{byPortion ? 'NGUYÊN LIỆU CÒN TỒN' : 'NGUYÊN LIỆU TRONG KHO'}</Text>
          <Text style={ui.metric}>{ready ? stock.length : '—'}</Text>
        </View>
        <View style={[styles.summaryIcon, { backgroundColor: color.active }]}>
          <Ionicons name={byPortion ? 'scale' : 'basket'} size={30} color={byPortion ? color.violet : color.orange} />
        </View>
      </View>
      {byPortion && ready && <PortionPlanner />}
      {ready && !stock.length && (
        <View style={[ui.card, styles.emptyCard]}>
          <Ionicons name={byPortion ? 'scale-outline' : 'basket-outline'} size={38} color={color.muted} />
          <Text style={ui.body}>Chưa có dữ liệu</Text>
          <Text style={[ui.muted, { textAlign: 'center' }]}>Nhấn nút + ở góc trên bên phải để thêm mới.</Text>
        </View>
      )}
      <Modal visible={adding} transparent animationType="slide" onRequestClose={closeAdding}>
        <Pressable style={styles.backdrop} onPress={closeAdding} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.sheet, { backgroundColor: color.group }]}
        >
          <View style={styles.handle} />
          <View style={[ui.between, { paddingHorizontal: 20, paddingBottom: 12 }]}>
            <View>
              <Text style={[ui.title, { fontSize: 27, marginBottom: 2 }]}>{byPortion ? 'Định lượng món ăn' : 'Cập nhật nguyên liệu'}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng" onPress={closeAdding} style={ui.circle}>
              <Ionicons name="close" size={24} color={color.text} />
            </Pressable>
          </View>
          <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
      <Segment
        items={[
          ['in', 'Nhập kho'],
          ['out', 'Xuất kho'],
        ]}
        current={direction}
        disabled={locked}
        select={(mode) => {
          setPaid('');
          setDirection(mode);
          setMessage('');
        }}
      />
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
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={ui.row}>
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
          </ScrollView>
        </View>
      )}
      <View style={ui.card}>
        <View style={[ui.between, { flexWrap: 'wrap' }]}>
          <Text style={ui.body}>Nhập nguyên liệu</Text>
          <Pressable
            disabled={locked}
            hitSlop={8}
            accessibilityRole="button"
            onPress={() => change(example)}
          >
            <Text style={ui.link}>Dùng mẫu</Text>
          </Pressable>
        </View>
        <View style={[ui.row, { alignItems: 'flex-start' }]}>
          <TextInput
          style={[ui.field, styles.transcript]}
          multiline
          accessibilityLabel="Nội dung nhận dạng"
          editable={!locked}
          value={voice.query}
          onChangeText={change}
          placeholderTextColor={color.muted}
          placeholder={byPortion ? 'Ví dụ: hai trăm gam gạo' : 'Ví dụ: hai ký gạo và ba lít sữa'}
        />
          <Pressable
          accessibilityRole="button"
          accessibilityLabel={voice.listening ? 'Dừng thu âm' : 'Bật mic'}
          accessibilityState={{ busy: voice.pending, disabled: voice.pending || saving }}
          disabled={voice.pending || saving}
          style={({ pressed }) => [
            styles.micButton,
            { backgroundColor: voice.listening ? color.pink : color.blue, opacity: pressed || saving ? 0.65 : 1 },
          ]}
          onPress={() => {
            if (!voice.listening) {
              setMessage('');
            }
            void voice.toggle();
          }}
        >
            {voice.pending ? <ActivityIndicator color={color.base} /> : (
              <Ionicons name={voice.listening ? 'stop' : 'mic'} size={24} color={color.base} />
            )}
          </Pressable>
        </View>
          {voice.listening && (
              <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.waveform}>
                {waveform.map((weight, index) => (
                  <View key={index} style={{
                    width: 4,
                    borderRadius: 2,
                    height: 4 + 22 * voice.volume * weight,
                    backgroundColor: color.pink,
                  }} />
                ))}
              </View>
          )}
        {!!voice.error && <Text style={[ui.muted, { color: color.pink }]}>{voice.error}</Text>}
      </View>
      <View style={ui.card}>
        <View style={ui.between}>
          <Text style={ui.body}>Kiểm tra trước khi lưu</Text>
          <Pressable disabled={locked} onPress={() => change('')} hitSlop={8}>
            <Text style={ui.link}>Xóa</Text>
          </Pressable>
        </View>
        {batch ? rows.map((item, index) => (
          <Text key={index} style={ui.body}>
            {index + 1}. {item.name ? `${item.amount} ${item.unit} ${item.name}` : phrases[index]}
          </Text>
        )) : <>
          <View style={ui.row}>
            {field('amount', byPortion ? 'Lượng mỗi phần' : 'Số lượng', '2')}
            {field('unit', 'Đơn vị', 'kg')}
          </View>
          {field('name', 'Tên nguyên liệu', 'Gạo')}
        </>}
        {byPortion && direction === 'in' && <Text style={ui.muted}>Khi nhập tổng lượng cả ngày, đặt số phần là 1. Nhập số bát ở mục Chốt ngày.</Text>}
        {byPortion && (
          <>
            <Text style={ui.muted}>Số phần</Text>
            <TextInput
              style={ui.field}
              accessibilityLabel="Số phần"
              editable={!locked}
              keyboardType="number-pad"
              value={count}
              onChangeText={setCount}
            />
          </>
        )}
        {direction === 'in' && !batch && (
          <>
            <Text style={ui.muted}>Tổng tiền đã trả cho lần nhập (đ)</Text>
            <TextInput
              accessibilityLabel="Tổng tiền đã trả"
              style={ui.field}
              placeholderTextColor={color.muted}
              editable={!locked}
              keyboardType="number-pad"
              value={paid}
              onChangeText={setPaid}
              placeholder="Để trống nếu chưa ghi chi"
            />
            <Text style={ui.muted}>Số tiền này tự vào sổ chi. Không nhập lại trong sổ.</Text>
          </>
        )}
        {ready && !batch && !problem && result.product && (
          <View style={{ gap: 5 }}>
            <Text style={ui.body}>
              {action} · {result.amount} {result.product.unit}
            </Text>
            <Text style={ui.muted}>
              Tồn sau giao dịch · {result.remaining} {result.product.unit}
            </Text>
          </View>
        )}
      </View>
          </ScrollView>
          <View style={[styles.footer, {
            backgroundColor: color.panel,
            borderTopColor: color.divider,
            paddingBottom: Math.max(inset.bottom, 12),
          }]}>
        {!!problem && !!(voice.query || edited) && !locked && <Text accessibilityLiveRegion="polite" style={ui.muted}>{problem}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!!problem || locked || !ready}
          onPress={save}
          style={[ui.primary, (!!problem || locked || !ready) && { backgroundColor: color.group }]}
        >
          <Text style={[ui.primaryText, (!!problem || locked || !ready) && { color: color.muted }]}>
            {saving ? 'Đang lưu…' : 'Xác nhận ' + action.toLowerCase()}
          </Text>
        </Pressable>
        {!!message && (
          <Text accessibilityLiveRegion="polite" style={ui.muted}>
            {message}
          </Text>
        )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Text style={[ui.heading, { marginLeft: 0 }]}>{byPortion ? 'Dữ liệu định lượng' : `Tồn kho (${stock.length})`}</Text>
      {!!stock.length && (
        <View style={styles.dataList}>
          {stock.map((item, index) => (
            <SwipeStockRow
              key={item.key}
              open={openRow === item.key}
              onOpen={() => setOpenRow(item.key)}
              onClose={() => setOpenRow((current) => current === item.key ? undefined : current)}
              onDelete={() => confirmDelete(item)}
            >
              <View style={styles.dataRow}>
                <Text style={[ui.body, styles.itemName]}>{item.name}</Text>
                <Text style={ui.muted}>{item.amount} {item.unit}</Text>
              </View>
              {index < stock.length - 1 && (
                <View style={{ height: StyleSheet.hairlineWidth, marginHorizontal: 16, backgroundColor: color.divider }} />
              )}
            </SwipeStockRow>
          ))}
        </View>
      )}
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

const styles = StyleSheet.create({
  transcript: { flex: 1, minHeight: 76, textAlignVertical: 'top' },
  footer: { paddingTop: 10, paddingHorizontal: 16, gap: 6, borderTopWidth: StyleSheet.hairlineWidth },
  micButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  waveform: { height: 26, flexDirection: 'row', alignItems: 'center', gap: 4 },
  summary: { minHeight: 126, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  emptyCard: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  dataList: { borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden' },
  dataRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  itemName: { flex: 1, fontWeight: '600' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#00000066' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '80%', borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' },
  handle: { width: 38, height: 5, borderRadius: 3, backgroundColor: '#8E8E9380', alignSelf: 'center', marginVertical: 10 },
  form: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
});
