import { useEffect, useState } from 'react';
import { FlatList, TextInput, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { type KitchenState, type Section, sections, watchKitchen } from './src/kitchen';

import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useVoiceSearch } from './src/useVoiceSearch';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { LotEditor } from './src/LotEditor';
import { daysLeft, expiryLabel, type Lot, issue } from './src/lots';

const storageKey = 'microkitchen.lots.v1';
const glass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[.,!?]+$/g, '')
    .trim();

const teal = '#0B4F4A';

export default function App() {
  const [section, select] = useState<Section>(sections[0]);
  const [{ data, status }, update] = useState<KitchenState>({ status: 'Đang kết nối…' });
  useEffect(() => watchKitchen(update), []);
  const [lots, setLots] = useState<Lot[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [editing, open] = useState<Lot | null | undefined>(undefined);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        const saved = JSON.parse(raw ?? '[]');
        if (
          !Array.isArray(saved) ||
          saved.some(
            (row) => typeof row?.id !== 'string' || typeof row.expiry !== 'string' || issue(row),
          )
        )
          throw Error();
        setLots(saved);
        setReady(true);
      })
      .catch(() => setLoadError(true));
    return () => clearInterval(timer);
  }, []);
  const voice = useVoiceSearch(editing === undefined);
  async function save(items: Lot[]) {
    const next = editing
      ? lots.flatMap((row) => (row.id === editing.id ? items : [row]))
      : [...items, ...lots];
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    setLots(next);
    if (!editing) select(sections[0]);
    voice.edit('');
    open(undefined);
  }
  const term = normalize(voice.query);
  const local = lots.map((lot) => ({ lot, days: daysLeft(lot.expiry, now) }));
  const alerts = local
    .filter(({ days }) => days !== null && days <= 3)
    .sort((a, b) => Number(a.days) - Number(b.days));
  const entries =
    section.key === 'alerts'
      ? alerts
      : section.key === 'storage'
        ? local.sort(
            (a, b) =>
              a.lot.place.localeCompare(b.lot.place, 'vi') ||
              (a.days ?? Infinity) - (b.days ?? Infinity),
          )
        : local;
  type Entry = { name: string; detail: string; value: string; lot?: Lot; urgent?: boolean };
  const combined: Entry[] = entries.map(({ lot, days }) => ({
    lot,
    name: section.key === 'storage' ? lot.place + ' · ' + lot.name : lot.name,
    detail:
      (section.key === 'storage' ? '' : lot.place + ' · ') +
      (lot.expiry ? lot.expiry + '\n' : '') +
      expiryLabel(days),
    value: lot.amount + ' ' + lot.unit,
    urgent: days !== null && days <= 3,
  }));
  for (const row of data?.[section.key] ?? [])
    combined.push({ ...row, detail: 'Firestore · ' + row.detail });
  const rows = combined.filter((row) =>
    normalize([row.name, row.detail, row.value].join(' ')).includes(term),
  );
  const [toolbarHeight, setToolbarHeight] = useState(80);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.screen}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1 }}>
          <FlatList
            key={section.key}
            data={rows}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[s.content, { paddingBottom: toolbarHeight + 32 }]}
            ListHeaderComponent={
              <>
                <View style={s.brand}>
                  <Ionicons name="shield-checkmark" size={28} color={teal} />
                  <Text style={s.logo}>MicroKitchen SafeGuard</Text>
                </View>
                <View style={s.hero}>
                  <Text style={s.status}>
                    {loadError
                      ? 'Không đọc được kho. Đã khóa ghi để bảo vệ dữ liệu.'
                      : ready
                        ? status
                        : 'Đang mở kho…'}
                  </Text>
                  <Text accessibilityRole="header" style={s.title}>
                    {section.title}
                  </Text>
                  {ready && (
                    <Text style={s.count}>
                      {rows.length} {section.unit}
                    </Text>
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={!ready || voice.listening || voice.pending}
                  onPress={() => open(null)}
                  style={s.add}
                >
                  <Ionicons name="add-circle" size={24} color={teal} />
                  <Text style={s.name}>Thêm nguyên liệu</Text>
                  <Ionicons name="mic-outline" size={21} color={teal} />
                </Pressable>
                {section.key === 'alerts' && (
                  <Text style={s.message}>
                    Các lô đã quá hạn hoặc còn tối đa 3 ngày theo hạn đã nhập.
                  </Text>
                )}
                <View style={s.search}>
                  <Ionicons name="search" size={21} color={teal} />
                  <TextInput
                    style={s.input}
                    value={voice.query}
                    onChangeText={voice.edit}
                    editable={!voice.listening}
                    accessibilityLabel="Tìm kiếm"
                    placeholder={voice.listening ? 'Đang nghe…' : 'Tìm kiếm trong mục này'}
                    placeholderTextColor="#58746E"
                    returnKeyType="search"
                  />
                  {!!voice.query && !voice.listening && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Xóa tìm kiếm"
                      hitSlop={10}
                      onPress={() => voice.edit('')}
                    >
                      <Ionicons name="close-circle" size={22} color="#58746E" />
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    disabled={voice.pending}
                    accessibilityLabel={voice.listening ? 'Dừng nghe' : 'Tìm bằng giọng nói'}
                    onPress={voice.toggle}
                    style={[s.mic, voice.listening && s.recording]}
                  >
                    <Ionicons name={voice.listening ? 'stop' : 'mic'} color="white" size={22} />
                  </Pressable>
                </View>
                {(voice.listening || voice.error) && (
                  <Text accessibilityLiveRegion="polite" style={s.message}>
                    {voice.listening ? 'Đang nghe… Nhấn dừng để kết thúc.' : voice.error}
                  </Text>
                )}
              </>
            }
            ListEmptyComponent={
              ready ? (
                <Text style={s.detail}>
                  {term
                    ? 'Không tìm thấy kết quả'
                    : section.key === 'alerts'
                      ? 'Không có cảnh báo'
                      : 'Kho trống. Thêm nguyên liệu để bắt đầu.'}
                </Text>
              ) : null
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole={item.lot ? 'button' : undefined}
                disabled={!item.lot || voice.listening || voice.pending}
                onPress={() => open(item.lot)}
                style={s.row}
              >
                <View style={s.label}>
                  <Text style={s.name}>{item.name}</Text>
                  <Text style={[s.detail, item.urgent && { color: '#A13827' }]}>{item.detail}</Text>
                </View>
                <Text style={s.value}>{item.value}</Text>
                {item.lot && <Ionicons name="chevron-forward" size={17} color={teal} />}
              </Pressable>
            )}
          />
          <View style={s.dock} onLayout={(e) => setToolbarHeight(e.nativeEvent.layout.height)}>
            <View style={s.tabs}>
              {glass ? (
                <GlassView glassEffectStyle="regular" style={StyleSheet.absoluteFill} />
              ) : (
                <BlurView
                  tint="light"
                  intensity={70}
                  experimentalBlurMethod="dimezisBlurView"
                  style={[StyleSheet.absoluteFill, s.frost]}
                />
              )}
              {sections.map((tab) => {
                const active = section === tab;
                const color = active ? teal : '#506764';
                return (
                  <Pressable
                    key={tab.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      voice.edit('');
                      select(tab);
                    }}
                    style={[s.tab, active && s.active]}
                  >
                    <Ionicons name={tab.icon} size={25} color={color} />
                    <Text style={[s.caption, { color }]}>
                      {tab.title}
                      {tab.key === 'alerts' && alerts.length ? ' (' + alerts.length + ')' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
        {editing !== undefined && (
          <LotEditor initial={editing} close={() => open(undefined)} save={save} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 24,
    backgroundColor: '#C9F0E1',
  },
  screen: { flex: 1, backgroundColor: '#F5F8F5' },
  content: { padding: 20, gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24 },
  logo: { fontSize: 19, fontWeight: '700', color: teal, flexShrink: 1 },
  hero: { backgroundColor: teal, padding: 24, borderRadius: 24, marginBottom: 8 },
  status: { color: '#C3F6D8', fontSize: 16, fontWeight: '600' },
  title: { color: 'white', fontWeight: '800', fontSize: 32, marginVertical: 8 },
  count: { color: 'white', fontSize: 18 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    backgroundColor: 'white',
    borderRadius: 18,
  },
  label: { flex: 1, gap: 4 },
  name: { fontSize: 20, fontWeight: '600', color: '#153633' },
  detail: { fontSize: 16, color: '#506764' },
  value: { fontSize: 19, fontWeight: '700', color: teal, maxWidth: '45%' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 30,
    backgroundColor: 'white',
    padding: 6,
    paddingLeft: 16,
    marginTop: 8,
  },
  input: { flex: 1, fontSize: 17, color: teal, minHeight: 44 },
  mic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recording: { backgroundColor: '#B63C43' },
  message: { color: teal, fontSize: 16, marginTop: 10 },
  dock: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    right: 12,
    borderRadius: 42,
    shadowColor: teal,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
  },
  tabs: {
    flexDirection: 'row',
    padding: 5,
    borderRadius: 42,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#FFFFFFDB',
  },
  frost: { backgroundColor: 'rgba(234,248,244,0.72)' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, gap: 5, borderRadius: 36 },
  active: { backgroundColor: '#A1DFCE99' },
  caption: { fontWeight: '600', fontSize: 14, textAlign: 'center' },
});
