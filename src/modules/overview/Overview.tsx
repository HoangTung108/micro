import { BluetoothButton } from '../bluetooth/Bluetooth';
import { Image, ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../ui/theme';
import { useStock } from '../stock/store';
import { features, type OpenFeature } from '../catalog/features';

export function Overview({
  open,
  browse,
  level,
  label,
}: {
  level: number | null;
  label: string;
  open: OpenFeature;
  browse: () => void;
}) {
  const { color, ui, dark, palette, signal: signals } = useTheme();
  const inset = useSafeAreaInsets();
  const background = dark ? color.base : '#F3F3F8';
  const card = [ui.card, { backgroundColor: dark ? color.group : color.panel }];
  const section = [ui.section, { marginTop: 22 }];
  const { stock, status } = useStock();
  const signal = level === null ? '#B6B6BE' : signals[level];
  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      <LinearGradient
        pointerEvents="none"
        colors={dark ? ['#914221', '#62301D', background] : ['#FFCB9E', '#FFE1C6', background]}
        locations={[0, 0.44, 1]}
        style={s.gradient}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: inset.top,
          paddingHorizontal: 16 + Math.max(inset.left, inset.right),
          paddingBottom: inset.bottom + 118,
          maxWidth: 680,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        <View style={{ height: 60, justifyContent: 'center' }}>
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1 }}>
              <Image
                source={require('../../../assets/logo.png')}
                accessibilityLabel="MicroKitchen SafeGuard"
                accessible
                resizeMode="contain"
                style={s.brand}
              />
            </View>
            <BluetoothButton />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Cảnh báo, ' + label}
              onPress={() => open('alerts')}
              style={s.notification}
            >
              <Ionicons name="notifications" size={23} color={signal} />
            </Pressable>
          </View>
        </View>
        <Text accessibilityRole="header" style={ui.title}>
          Tổng quan
        </Text>
        <View style={section}>
          <View style={ui.between}>
            <Text style={ui.heading}>Bếp của tôi</Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={browse}
              style={{ marginRight: 16 }}
            >
              <Text style={ui.link}>Xem tất cả</Text>
            </Pressable>
          </View>
          <Pressable
            style={[card, { minHeight: 138, justifyContent: 'space-between' }]}
            onPress={() => open('inventory')}
            accessibilityRole="button"
          >
            <View style={ui.between}>
              <View style={ui.row}>
                <Ionicons name="basket" size={19} color={color.orange} />
                <Text style={[ui.body, { color: color.orange, fontWeight: '600' }]}>
                  Nguyên liệu
                </Text>
              </View>
              <Chevron />
            </View>
            <View style={ui.between}>
              <View style={{ flex: 1 }}>
                <Text style={[s.metric, { color: color.text }]}>
                  {status === 'ready' ? stock.length : '—'}
                </Text>
                <Text style={ui.muted}>
                  {status === 'ready' ? 'Mặt hàng còn trong kho' : 'Chưa có dữ liệu'}
                </Text>
              </View>
              <Ionicons name="basket-outline" size={62} color="#72402F" />
            </View>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={browse}
          style={[card, ui.between, { marginTop: 18 }]}
        >
          <Ionicons name="grid" color={color.blue} size={20} />
          <Text style={[ui.body, { flex: 1, marginLeft: 8 }]}>Danh mục bếp</Text>
          <Chevron />
        </Pressable>
        <View style={section}>
          <Text style={ui.heading}>Kinh doanh</Text>
          <View style={card}>
            {(['accounts', 'statistics', 'shopping'] as const).map((id) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                onPress={() => open(id)}
                style={[ui.row, { minHeight: 40 }]}
              >
                <Ionicons name={features[id].icon} size={22} color={color[features[id].accent]} />
                <Text style={[ui.body, { flex: 1 }]}>{features[id].title}</Text>
                <Chevron />
              </Pressable>
            ))}
          </View>
          <Text style={ui.heading}>Theo dõi</Text>
          {(['storage', 'expiry', 'alerts'] as const).map((id) => {
            const item = features[id];
            const accent =
              id === 'alerts'
                ? level === null
                  ? color.muted
                  : palette[level]
                : color[item.accent];
            return (
              <Pressable key={id} accessibilityRole="button" style={card} onPress={() => open(id)}>
                <View style={ui.between}>
                  <View style={ui.row}>
                    <Ionicons name={item.icon} size={20} color={accent} />
                    <Text style={[ui.body, { color: accent, fontWeight: '600' }]}>
                      {item.title}
                    </Text>
                  </View>
                  <Chevron />
                </View>
                <View style={[s.empty, { borderColor: color.divider }]}>
                  <Text style={[ui.muted, id === 'alerts' && { color: accent }]}>
                    {id === 'alerts' ? label : 'Chưa có dữ liệu'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
function Chevron() {
  return <Ionicons name="chevron-forward" color="#818185" size={19} />;
}
const s = StyleSheet.create({
  gradient: { position: 'absolute', top: 0, width: '100%', height: 290 },
  brand: {
    width: 37,
    height: 44,
  },
  notification: {
    width: 43,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metric: { fontSize: 32, color: 'white', fontWeight: '700' },
  empty: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
});
