import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { blank, issue, parseList, places, type Lot } from './lots';
import { useVoiceSearch } from './useVoiceSearch';

type Props = { initial: Lot | null; close: () => void; save: (rows: Lot[]) => Promise<void> };

export function LotEditor({ initial, close, save }: Props) {
  const voice = useVoiceSearch();
  const [rows, setRows] = useState<Lot[]>(initial ? [initial] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = busy || voice.pending || voice.listening;
  function patch(id: string, changes: Partial<Lot>) {
    setError('');
    setRows((old) => old.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  }
  function append() {
    const added = parseList(voice.query);
    if (!added.length) return;
    setRows([...rows, ...added]);
    voice.edit('');
    setError('');
  }
  async function commit(items: Lot[]) {
    if (locked) return;
    const cleaned = items.map((row) => ({
      ...row,
      name: row.name.trim(),
      unit: row.unit.trim(),
      place: row.place.trim(),
      expiry: row.expiry.trim(),
      amount: row.amount.trim(),
    }));
    for (const [index, row] of cleaned.entries()) {
      const problem = issue(row);
      if (problem) return setError('Lô ' + (index + 1) + ' · ' + problem);
    }
    setBusy(true);
    try {
      await save(cleaned);
    } catch {
      setError('Không lưu được. Hãy thử lại.');
      setBusy(false);
    }
  }
  return (
    <Modal animationType="slide" onRequestClose={() => !busy && close()}>
      <SafeAreaView style={s.screen}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.bar}>
            <Text style={s.title}>{initial ? 'Cập nhật lô' : 'Nhập nguyên liệu'}</Text>
            <Pressable disabled={busy} onPress={close} accessibilityLabel="Đóng" hitSlop={10}>
              <Ionicons name="close" size={28} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
            {!initial && (
              <>
                <Text style={s.note}>Nói hoặc gõ từng món, ngăn cách bằng “và” hoặc dấu phẩy.</Text>
                <TextInput
                  style={[s.field, { minHeight: 86 }]}
                  multiline
                  editable={!locked}
                  value={voice.query}
                  onChangeText={voice.edit}
                  placeholder="2 kg cà chua ngăn mát và 5 quả trứng ngăn mát"
                  placeholderTextColor="#637970"
                  accessibilityLabel="Danh sách đọc vào"
                />
                <View style={s.line}>
                  <Pressable
                    style={[s.button, { flex: 1 }, voice.listening && { backgroundColor: '#AF343A' }]}
                    disabled={busy || voice.pending}
                    onPress={voice.toggle}
                  >
                    <Ionicons name={voice.listening ? 'stop' : 'mic'} color="white" size={20} />
                    <Text style={s.white}>{voice.listening ? 'Dừng' : 'Đọc món'}</Text>
                  </Pressable>
                  <Pressable
                    style={[s.button, { flex: 1 }, (locked || !voice.query.trim()) && s.dim]}
                    disabled={locked || !voice.query.trim()}
                    onPress={append}
                  >
                    <Text style={s.white}>Lên danh sách</Text>
                  </Pressable>
                </View>
                {!!voice.error && <Text style={s.warn}>{voice.error}</Text>}
                <Text style={s.note}>
                  Kiểm tra từng lô trước khi lưu. Nhập hạn dùng theo nhãn sản phẩm.
                </Text>
              </>
            )}
            {rows.map((row, index) => (
              <View key={row.id} style={s.card}>
                <View style={s.line}>
                  <Text style={s.heading}>Lô {index + 1}</Text>
                  {!initial && (
                    <Pressable
                      hitSlop={8}
                      onPress={() => {
                        setRows(rows.filter((item) => item.id !== row.id));
                        setError('');
                      }}
                    >
                      <Text style={s.warn}>Bỏ khỏi danh sách</Text>
                    </Pressable>
                  )}
                </View>
                <TextInput
                  accessibilityLabel="Tên nguyên liệu"
                  style={s.field}
                  placeholder="Tên nguyên liệu"
                  value={row.name}
                  onChangeText={(name) => patch(row.id, { name })}
                />
                <Text style={s.note}>Số lượng còn lại và đơn vị</Text>
                <View style={s.line}>
                  <TextInput
                    accessibilityLabel="Số lượng"
                    style={[s.field, { flex: 1 }]}
                    keyboardType="decimal-pad"
                    placeholder="0,5"
                    value={row.amount}
                    onChangeText={(amount) => patch(row.id, { amount })}
                  />
                  <TextInput
                    accessibilityLabel="Đơn vị"
                    style={[s.field, { flex: 1 }]}
                    placeholder="kg, g, quả…"
                    value={row.unit}
                    onChangeText={(unit) => patch(row.id, { unit })}
                  />
                </View>
                <Text style={s.note}>Nơi bảo quản</Text>
                <View style={[s.line, { flexWrap: 'wrap' }]}>
                  {places.map((place) => (
                    <Pressable
                      key={place}
                      onPress={() => patch(row.id, { place })}
                      style={[s.chip, row.place === place && s.chosen]}
                    >
                      <Text style={s.note}>{place}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  accessibilityLabel="Nơi bảo quản"
                  style={s.field}
                  placeholder="Nhập nơi bảo quản"
                  value={row.place}
                  onChangeText={(place) => patch(row.id, { place })}
                />
                <Text style={s.note}>Hạn dùng (tùy chọn)</Text>
                <TextInput
                  accessibilityLabel="Hạn dùng"
                  style={s.field}
                  placeholder="DD/MM/YYYY"
                  value={row.expiry}
                  onChangeText={(expiry) => patch(row.id, { expiry })}
                />
              </View>
            ))}
            {initial ? (
              <Pressable
                disabled={busy}
                onPress={() =>
                  Alert.alert('Xóa lô ' + initial.name + '?', 'Lô sẽ được gỡ khỏi kho.', [
                    { text: 'Hủy' },
                    { text: 'Xóa', style: 'destructive', onPress: () => commit([]) },
                  ])
                }
              >
                <Text style={s.warn}>Xóa lô / Đã dùng hết</Text>
              </Pressable>
            ) : (
              <Pressable disabled={locked} style={s.chip} onPress={() => setRows([...rows, blank()])}>
                <Text style={s.heading}>＋ Thêm thủ công</Text>
              </Pressable>
            )}
          </ScrollView>
          <View style={{ padding: 16, gap: 6 }}>
            {!!error && <Text style={s.warn}>{error}</Text>}
            {rows.length > 0 && !!voice.query.trim() && (
              <Text style={s.note}>Bấm “Lên danh sách” hoặc xóa phần vừa đọc trước khi lưu.</Text>
            )}
            <Pressable
              disabled={locked || !rows.length || !!voice.query.trim()}
              style={[s.button, (locked || !rows.length || !!voice.query.trim()) && s.dim]}
              onPress={() => commit(rows)}
            >
              <Text style={s.white}>
                {busy ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : 'Lưu ' + rows.length + ' lô vào kho'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F6F3' },
  body: { padding: 16, gap: 14 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18 },
  title: { fontWeight: '700', fontSize: 23, color: '#0B4F4A' },
  heading: { fontSize: 17, fontWeight: '600', color: '#0B4F4A' },
  card: { backgroundColor: 'white', borderRadius: 20, padding: 16, gap: 10 },
  field: {
    padding: 12,
    fontSize: 17,
    color: '#153633',
    borderWidth: 1,
    borderColor: '#C5DCD5',
    backgroundColor: 'white',
    borderRadius: 14,
  },
  line: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'space-between' },
  chip: { borderRadius: 14, padding: 10, backgroundColor: '#EDF4F1', alignItems: 'center' },
  chosen: { backgroundColor: '#A1DFCE' },
  button: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0B4F4A',
    borderRadius: 24,
    minHeight: 48,
    padding: 8,
  },
  white: { color: 'white', fontSize: 16, fontWeight: '600', flexShrink: 1 },
  dim: { opacity: 0.45 },
  warn: { color: '#A13827', fontSize: 16 },
  note: { color: '#345B55', fontSize: 16 },
});
