import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export const features = {
  inventory: { title: 'Nguyên liệu', icon: 'basket', accent: 'orange' },
  storage: { title: 'Bảo quản', icon: 'snow', accent: 'blue' },
  portions: { title: 'Định lượng', icon: 'scale', accent: 'violet' },
  expiry: { title: 'Hạn sử dụng', icon: 'calendar', accent: 'green' },
  alerts: { title: 'Cảnh báo', icon: 'notifications', accent: 'pink' },
  accounts: { title: 'Sổ thu chi', icon: 'wallet', accent: 'green' },
  statistics: { title: 'Thống kê', icon: 'bar-chart', accent: 'blue' },
  shopping: { title: 'Mua ngày mai', icon: 'cart', accent: 'mint' },
  intake: { title: 'Nhập kho', icon: 'arrow-down-circle', accent: 'orange' },
  usage: { title: 'Xuất kho', icon: 'arrow-up-circle', accent: 'violet' },
} as const satisfies Record<
  string,
  { title: string; icon: ComponentProps<typeof Ionicons>['name']; accent: string }
>;
export type Feature = keyof typeof features;
export const ids = Object.keys(features) as Feature[];
export type OpenFeature = (id: Feature) => void;
