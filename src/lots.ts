export type Lot = {
  id: string;
  name: string;
  amount: string;
  unit: string;
  place: string;
  expiry: string;
};

export const places = ['Ngăn mát', 'Ngăn đông', 'Kho khô'];
export function blank(): Lot {
  return {
    id: Date.now() + '-' + Math.random().toString(36).slice(2),
    name: '',
    amount: '',
    unit: '',
    place: '',
    expiry: '',
  };
}

const numbers: Record<string, string> = {
  nửa: '0,5',
  một: '1',
  hai: '2',
  ba: '3',
  bốn: '4',
  năm: '5',
  sáu: '6',
  bảy: '7',
  tám: '8',
  chín: '9',
  mười: '10',
};
export const units: Record<string, string> = {
  'ki lô gam': 'kg',
  'ki lô': 'kg',
  'ki-lô-gam': 'kg',
  kilôgam: 'kg',
  kilo: 'kg',
  ký: 'kg',
  cân: 'kg',
  kg: 'kg',
  gam: 'g',
  gram: 'g',
  g: 'g',
  lạng: 'lạng',
  lít: 'lít',
  l: 'lít',
  ml: 'ml',
  quả: 'quả',
  trái: 'trái',
  cái: 'cái',
  củ: 'củ',
  hộp: 'hộp',
  chai: 'chai',
  gói: 'gói',
  bó: 'bó',
  túi: 'túi',
  con: 'con',
  lon: 'lon',
  phần: 'phần',
  miếng: 'miếng',
};
for (const [word, digit] of Object.entries(numbers)) {
  if (Number(digit) >= 1 && Number(digit) <= 9) {
    numbers[word + ' trăm'] = digit + '00';
    if (digit !== '1') numbers[word + ' mươi'] = digit + '0';
    numbers['mười ' + (digit === '5' ? 'lăm' : word)] = '1' + digit;
  }
}
const quantity = new RegExp(
  '(?:^| )([0-9]+(?:[.,][0-9]+)?|' +
    Object.keys(numbers).join('|') +
    ') *(' +
    Object.keys(units).join('|') +
    ')(?= |$)',
);

export function parseList(input: string): Lot[] {
  return input
    .toLowerCase()
    .normalize('NFC')
    .replace(/([^0-9]),(?=[0-9])/g, '$1;')
    .split(/,(?!\d)|[;\n]+|\s+(?:và|rồi|với)\s+/)
    .map((part) =>
      part
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/[.!?]+$/, '')
        .replace(/^(?:thêm|nhập|mua) /, ''),
    )
    .filter(Boolean)
    .map((part) => {
      const row = blank();
      part = part
        .replace(/(?:hạn dùng|hạn sử dụng|hết hạn|hạn|hsd) (\d{1,2}\/\d{1,2}\/\d{4})/, (_, date) => {
          row.expiry = date;
          return '';
        })
        .trim();
      for (const place of places) {
        if (part.endsWith(place.toLowerCase())) {
          row.place = place;
          part = part
            .slice(0, -place.length)
            .trim()
            .replace(/ (?:để ở|để|ở|trong|vào)$/, '');
          break;
        }
      }
      const match = quantity.exec(part);
      if (match && !/(?:trăm|mươi|phẩy|lẻ|linh) $/.test(part.slice(0, match.index + 1))) {
        row.amount = numbers[match[1]] ?? match[1].replace('.', ',');
        row.unit = units[match[2]];
        part = part.replace(quantity, ' ');
      }
      row.name = part.trim().replace(/\s+/g, ' ');
      return row;
    });
}

export function daysLeft(expiry: string, now = new Date()) {
  if (!expiry) return null;
  if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(expiry)) return NaN;
  const [d, m, y] = expiry.split('/').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return NaN;
  return (date.getTime() - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000;
}

export function issue(row: Lot) {
  if (!row.name.trim() || !row.unit.trim() || !row.place.trim())
    return 'Nhập tên, đơn vị và nơi bảo quản.';
  const amount = Number(row.amount.replace(',', '.'));
  if (!/^\d+([.,]\d+)?$/.test(row.amount) || !Number.isFinite(amount) || amount <= 0)
    return 'Số lượng phải lớn hơn 0.';
  if (Number.isNaN(daysLeft(row.expiry))) return 'Hạn dùng cần đúng ngày/tháng/năm.';
}

export function expiryLabel(days: number | null) {
  if (days === null) return 'Chưa nhập hạn dùng';
  if (days < 0) return 'Quá hạn ' + -days + ' ngày';
  if (days === 0) return 'Đến hạn hôm nay';
  return 'Còn ' + days + ' ngày';
}
