import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { features } from '../catalog/features';
import { Page } from '../../ui/Page';
import { useTheme } from '../../ui/theme';
import { featureMethods } from './methods';

export function FeatureScreen({ id, back }: { id: keyof typeof featureMethods; back?: () => void }) {
  const { color, ui } = useTheme();
  const items = featureMethods[id]();
  const item = features[id];
  return (
    <Page
      title={item.title}
      top={
        back && (
          <Pressable
            accessibilityRole="button"
            onPress={back}
            style={[ui.row, { alignSelf: 'flex-start' }]}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={22} color={color.blue} />
            <Text style={ui.link}>Quay lại</Text>
          </Pressable>
        )
      }
    >
      {items.length ? (
        <View style={{ gap: 12 }}>
          {items.map((row) => (
            <View key={row.id} style={ui.card}>
              <Text style={ui.body}>{row.title}</Text>
              {!!row.detail && <Text style={ui.muted}>{row.detail}</Text>}
            </View>
          ))}
        </View>
      ) : (
        <View style={[ui.card, { paddingVertical: 48, alignItems: 'center' }]}>
          <Ionicons name={item.icon} color={color[item.accent]} size={38} />
          <Text style={ui.muted}>Chưa có dữ liệu</Text>
        </View>
      )}
    </Page>
  );
}
