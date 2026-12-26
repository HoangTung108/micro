import { type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme';

export function Page({ title, children, top }: { title: string; children: ReactNode; top?: ReactNode }) {
  const { ui } = useTheme();
  const inset = useSafeAreaInsets();
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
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
      <View style={{ height: 62, justifyContent: 'center' }}>{top}</View>
      <Text accessibilityRole="header" style={ui.title}>
        {title}
      </Text>
      {children}
    </ScrollView>
  );
}
