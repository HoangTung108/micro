import { Pressable, Text, View } from 'react-native';
import { useTheme } from './theme';
export function Segment<T extends string | number>({
  items,
  current,
  select,
  disabled = false,
  compact = false,
}: {
  items: readonly (readonly [T, string])[];
  current: T;
  select: (key: T) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const { ui, color } = useTheme();
  return (
    <View style={[ui.row, { backgroundColor: color.track, gap: 0, padding: 2, borderRadius: 24 }]}>
      {items.map(([id, label]) => (
        <Pressable
          key={id}
          disabled={disabled}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === current, disabled }}
          hitSlop={{ top: 4, bottom: 4 }}
          onPress={() => select(id)}
          style={[
            {
              flex: 1,
              borderRadius: 21,
              minHeight: compact ? 28 : 36,
              alignItems: 'center',
              justifyContent: 'center',
            },
            current === id && ui.selected,
          ]}
        >
          <Text
            style={{
              color: color.text,
              fontSize: compact ? 13 : 14,
              fontWeight: '600',
              textAlign: 'center',
            }}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
