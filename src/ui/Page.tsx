import type { ReactNode, ComponentProps } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from './theme';

type HeaderProps = { title: string; back?: () => void; right?: ReactNode; wide?: boolean };
export function CircleButton({
  icon,
  label,
  onPress,
  tint,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  tint?: string;
}) {
  const { color, ui } = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [ui.circle, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={icon} size={icon === 'add' ? 28 : 23} color={tint ?? color.text} />
    </Pressable>
  );
}
export function Header({ title, back, right, wide }: HeaderProps) {
  const { ui, color } = useTheme();
  const size = wide ? 94 : 44;
  return (
    <View
      style={[
        ui.between,
        { backgroundColor: color.base, minHeight: 52, paddingVertical: 4, paddingHorizontal: 16 },
      ]}
    >
      <View style={{ width: size }}>
        {back && <CircleButton label="Quay lại" icon="chevron-back" onPress={back} />}
      </View>
      <Text
        accessibilityRole="header"
        style={[ui.body, { flex: 1, textAlign: 'center', fontWeight: '700', fontSize: 18 }]}
      >
        {title}
      </Text>
      <View style={{ width: size, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
export function Page({
  children,
  lead,
  ...header
}: HeaderProps & { children: ReactNode; lead?: ReactNode }) {
  const { color } = useTheme();
  const inset = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: color.base,
        paddingTop: inset.top,
        paddingLeft: inset.left,
        paddingRight: inset.right,
      }}
    >
      <Header {...header} />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: color.group }}
        contentContainerStyle={{ paddingBottom: inset.bottom + 118 }}
      >
        {lead && (
          <View style={{ backgroundColor: color.base }}>
            <View style={{ padding: 16, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
              {lead}
            </View>
          </View>
        )}
        <View style={{ padding: 16, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}
