import { Text, View } from 'react-native';
import { useTheme } from '../../ui/theme';
import { day, dateLabel, money, type recommendations } from './model';

export function Purchases({ items, now }: { items: ReturnType<typeof recommendations>; now: number }) {
  const { ui, color } = useTheme();
  const needed = items.filter((i) => i.needed);
  const priced = needed.filter((i) => i.budget !== undefined);
  return (
    <>
      <View style={ui.card}>
        <Text style={ui.body}>Dự kiến mua ngày {dateLabel(day(now, 1))}</Text>
        <Text style={[ui.title, { fontSize: 27, marginBottom: 0 }]}>{needed.length} mặt hàng</Text>
        {!!priced.length && (
          <Text style={ui.link}>
            Tạm tính {money(priced.reduce((sum, i) => sum + (i.budget ?? 0), 0))}
          </Text>
        )}
        {priced.length < needed.length && (
          <Text style={ui.muted}>Chưa tính {needed.length - priced.length} mặt hàng thiếu giá mua.</Text>
        )}
        <Text style={ui.muted}>
          Lượng xuất trung bình mỗi ngày trừ tồn hiện tại. Tính từ lần ghi nhận đầu tiên, tối đa 14 ngày
          kể cả hôm nay và ngày không xuất. Giá dựa trên lần nhập có ghi tiền gần nhất.
        </Text>
      </View>
      {!items.length && <Text style={ui.muted}>Nhập và xuất nguyên liệu để tạo dự báo.</Text>}
      {items.map((i) => (
        <View key={i.key} style={ui.card}>
          <View style={ui.between}>
            <Text style={[ui.body, { flex: 1, fontWeight: '600' }]}>{i.name}</Text>
            <Text style={{ color: i.needed ? color.blue : color.muted, fontWeight: '600' }}>
              {!i.hasUsage ? 'Chưa có lượt xuất' : i.needed ? 'Mua ' + i.buy + ' ' + i.unit : 'Đủ tồn'}
            </Text>
          </View>
          <Text style={ui.muted}>
            Tồn {i.available} {i.unit} · Dùng {i.demand} {i.unit}/ngày
          </Text>
          <Text style={ui.muted}>
            {i.days} ngày dữ liệu{i.needed && i.budget !== undefined ? ' · ' + money(i.budget) : ''}
          </Text>
        </View>
      ))}
    </>
  );
}
