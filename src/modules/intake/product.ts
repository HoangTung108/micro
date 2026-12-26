import { units } from '../../lots';

export type Product = { amount: string; unit: string; name: string };
export const example = 'Mười hai hộp cơm gà';
const aliases: Record<string, string> = {
  ...units,
  suất: 'suất',
  khay: 'khay',
  ly: 'ly',
  cốc: 'cốc',
  tô: 'tô',
  bát: 'bát',
  đĩa: 'đĩa',
  ổ: 'ổ',
  chiếc: 'chiếc',
  thùng: 'thùng',
  hũ: 'hũ',
  lọ: 'lọ',
  'ki lô gram': 'kg',
  kilogram: 'kg',
  kí: 'kg',
  'mi li lít': 'ml',
  mililít: 'ml',
};
const unitKeys = Object.keys(aliases).sort((a, b) => b.length - a.length);
const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function digit(word: string) {
  const value = digits.indexOf(word);
  return value < 0 ? undefined : value;
}

function integer(text: string): number | undefined {
  if (/^\d+$/.test(text)) return Number(text);
  const words = text.split(' ');
  let total = 0;
  if (words[1] === 'trăm') {
    const hundreds = digit(words[0]);
    if (!hundreds) return;
    total = hundreds * 100;
    words.splice(0, 2);
    if (!words.length) return total;
    if (words[0] === 'lẻ' || words[0] === 'linh') words.shift();
  }
  let tens = 0;
  if (words[0] === 'mười') {
    tens = 1;
    words.shift();
  } else if (words[1] === 'mươi') {
    tens = digit(words[0]) ?? 0;
    if (tens < 2) return;
    words.splice(0, 2);
  }
  if (!words.length) return tens ? total + tens * 10 : undefined;
  if (words.length !== 1) return;
  const last = words[0];
  const ones =
    tens > 1 && last === 'mốt'
      ? 1
      : tens && last === 'lăm'
        ? 5
        : tens && last === 'tư'
          ? 4
          : digit(last);
  if (ones !== undefined) return total + tens * 10 + ones;
}

function amount(text: string) {
  if (text === 'nửa') return '0,5';
  const parts = text.split(/\s*[,.]\s*| phẩy /);
  const whole = integer(parts[0]);
  if (whole === undefined || parts.length > 2) return '';
  if (parts.length === 1) return String(whole);
  const decimal = parts[1].split(' ').map((word) => (/^\d+$/.test(word) ? word : digit(word)));
  if (decimal.some((n) => n === undefined)) return '';
  return String(whole) + ',' + decimal.join('');
}

export function parseProduct(input: string): Product {
  const text = input
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/[\r\n]+/g, '; ')
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/, '')
    .replace(/^(?:nhập kho|xuất kho|nhập|xuất|thêm) /, '')
    .replace(/^(\d+(?:[.,]\d+)?)(?=[a-zà-ỹ])/, '$1 ');
  for (const key of unitKeys) {
    const at = (' ' + text + ' ').indexOf(' ' + key + ' ');
    if (at < 0) continue;
    const quantity = amount(text.slice(0, at).trim());
    if (!quantity && at > 0) continue;
    return { amount: quantity, unit: aliases[key], name: text.slice(at + key.length + 1).trim() };
  }
  return { amount: '', unit: '', name: '' };
}

export function productPhrases(input: string): string[] {
  return input.normalize('NFC').trim()
    .split(/[;\r\n]+|(?<!\d),|,(?!\d)|\s+(?:và|rồi)\s+/iu)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function validateProduct(row: Product) {
  const n = Number(row.amount.replace(',', '.'));
  if (!/^\d+(?:[.,]\d+)?$/.test(row.amount) || !Number.isFinite(n) || n <= 0)
    return 'Nhập số lượng lớn hơn 0.';
  if (!Object.prototype.hasOwnProperty.call(aliases, row.unit.trim().toLowerCase()))
    return 'Kiểm tra đơn vị, ví dụ hộp, phần, kg hoặc lít.';
  if (!row.name.trim()) return 'Nhập tên nguyên liệu.';
  if (
    /[;\n,]/.test(row.name) ||
    row.name
      .split(/(?:[.!?]|\s+(?:và|rồi|với))\s+/)
      .slice(1)
      .some((part) => parseProduct(part).amount)
  )
    return 'Mỗi lần chỉ nhập một nguyên liệu.';
}

export function normalizeProduct(row: Product): Product {
  return {
    amount: row.amount.replace('.', ','),
    unit: aliases[row.unit.trim().toLowerCase()],
    name: row.name.trim(),
  };
}
