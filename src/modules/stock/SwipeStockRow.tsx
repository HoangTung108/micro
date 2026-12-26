import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useReducedMotion } from '../../ui/useReducedMotion';
import { useTheme } from '../../ui/theme';

const actionWidth = 72;

export function SwipeStockRow({ children, open, onOpen, onClose, onDelete }: {
  children: ReactNode;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { color } = useTheme();
  const reducedMotion = useReducedMotion();
  const [offset] = useState(() => new Animated.Value(0));
  const settle = useMemo(() => (revealed: boolean) => {
    const toValue = revealed ? -actionWidth : 0;
    if (reducedMotion) offset.setValue(toValue);
    else Animated.timing(offset, { toValue, duration: 160, useNativeDriver: true }).start();
  }, [offset, reducedMotion]);

  useEffect(() => {
    settle(open);
    return () => offset.stopAnimation();
  }, [offset, open, settle]);

  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) =>
      Math.abs(dx) > Math.max(10, Math.abs(dy) * 1.4) && (open || dx < 0),
    onPanResponderMove: (_, { dx }) => {
      const position = (open ? -actionWidth : 0) + dx;
      offset.setValue(Math.max(-actionWidth, Math.min(0, position)));
    },
    onPanResponderRelease: (_, { dx }) => {
      const revealed = open ? dx < actionWidth / 2 : dx <= -actionWidth / 2;
      settle(revealed);
      if (revealed) onOpen();
      else onClose();
    },
    onPanResponderTerminate: () => settle(open),
  });

  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.delete, { backgroundColor: color.pink }]}
        accessibilityRole="button"
        accessibilityLabel="Xóa nguyên liệu"
        importantForAccessibility={open ? 'yes' : 'no-hide-descendants'}
        accessibilityElementsHidden={!open}
        onPress={onDelete}
      >
        <Ionicons name="trash-outline" size={24} color={color.base} />
      </Pressable>
      <Animated.View
        {...responder.panHandlers}
        accessible
        accessibilityActions={[{ name: 'delete', label: 'Xóa nguyên liệu' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'delete') onDelete();
        }}
        style={{ backgroundColor: color.panel, transform: [{ translateX: offset }] }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { overflow: 'hidden' },
  delete: { position: 'absolute', right: 0, top: 0, bottom: 0, width: actionWidth, alignItems: 'center', justifyContent: 'center' },
});
