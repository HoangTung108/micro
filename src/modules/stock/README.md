# Kho dùng chung

Nhúng StockPanel trong vùng cuộn của màn hình. StockPanel không tạo thanh điều hướng. StockScreen đã có tiêu đề và vùng cuộn riêng.

```tsx
import { StockPanel } from './src/modules/stock';

function RecipeStock() {
  return <StockPanel initialDirection="out" byPortion />;
}
```

Bỏ byPortion để nhập tổng lượng. initialDirection mặc định là in. Người dùng có thể chuyển nhập và xuất ngay trên biểu mẫu.

## Dùng riêng phần tính toán

```ts
import { loadStock, preview, recordStock, useStock } from './src/modules/stock';

const rice = { name: 'Gạo', amount: '200', unit: 'g' };

function useRicePreview() {
  const { stock, status } = useStock();
  return status === 'ready' ? preview(stock, rice, 'out', '3') : null;
}

async function confirmOutsideReact() {
  await loadStock();
  await recordStock(rice, 'out', '3');
}
```

useStock tự tải dữ liệu và theo dõi thay đổi. preview không ghi dữ liệu. Chỉ gọi recordStock khi người dùng xác nhận. Phương thức này kiểm tra lại số tồn trước khi ghi và trả về giao dịch đã lưu. Xử lý lỗi nếu không đủ tồn hoặc thiết bị không ghi được.

Mỗi giao dịch áp dụng cho một nguyên liệu. Tên được so khớp sau khi chuẩn hóa Unicode, chữ hoa và khoảng trắng. Các nhóm quy đổi gồm kg, lạng, g và lít, ml. Đơn vị đóng gói được theo dõi riêng. Kho lưu trên thiết bị bằng AsyncStorage, khóa microkitchen.products.v1.
