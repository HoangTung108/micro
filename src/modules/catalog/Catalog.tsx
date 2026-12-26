import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { features, ids, type OpenFeature } from './features';
import { useVoiceSearch } from '../../useVoiceSearch';

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
export function Catalog({ open }: { open: OpenFeature }) {
  const { color, ui } = useTheme();
  const voice = useVoiceSearch();
  const { fontScale, width } = useWindowDimensions();
  const visible = ids.filter((id) => fold(features[id].title).includes(fold(voice.query)));
  return (
    <Page
      title="Danh mục"
      lead={
        <>
          <View style={[ui.row, s.search, { backgroundColor: color.group }]}>
            <Ionicons name="search" color={color.text} size={21} />
            <TextInput
              style={[ui.body, { flex: 1, minHeight: 44 }]}
              accessibilityLabel="Tìm danh mục"
              value={voice.query}
              onChangeText={voice.edit}
              placeholderTextColor={color.muted}
              placeholder={voice.listening ? 'Đang nghe…' : 'Tìm kiếm'}
              editable={!voice.listening}
              returnKeyType="search"
            />
            {!!voice.query && !voice.listening && (
              <Pressable accessibilityLabel="Xóa" hitSlop={6} onPress={() => voice.edit('')}>
                <Ionicons name="close-circle" size={19} color={color.muted} />
              </Pressable>
            )}
            <Pressable
              disabled={voice.pending}
              accessibilityLabel={voice.listening ? 'Dừng nghe' : 'Tìm bằng giọng nói'}
              hitSlop={9}
              onPress={voice.toggle}
            >
              <Ionicons
                name={voice.listening ? 'stop-circle' : 'mic-outline'}
                color={voice.listening ? color.orange : color.text}
                size={22}
              />
            </Pressable>
          </View>
          {!!voice.error && <Text style={ui.muted}>{voice.error}</Text>}
        </>
      }
    >
      <View style={ui.section}>
        <Text style={ui.heading}>Quản lý bếp</Text>
        <View style={s.grid}>
          {visible.map((id) => {
            const item = features[id];
            return (
              <Pressable
                accessibilityRole="button"
                key={id}
                onPress={() => open(id)}
                style={({ pressed }) => [
                  ui.card,
                  {
                    width: fontScale > 1.35 || width < 340 ? '100%' : '48.5%',
                    minHeight: 114,
                    opacity: pressed ? 0.68 : 1,
                  },
                ]}
              >
                <Ionicons name={item.icon} size={32} color={color[item.accent]} />
                <Text style={[ui.body, { fontWeight: '600' }]}>{item.title}</Text>
              </Pressable>
            );
          })}
        </View>
        {!visible.length && <Text style={ui.muted}>Không tìm thấy danh mục</Text>}
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  search: { borderRadius: 25, paddingHorizontal: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 },
});
