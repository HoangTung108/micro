import { test } from 'node:test';
import assert from 'node:assert/strict';
import { example, normalizeProduct, parseProduct, productPhrases, validateProduct } from '../src/modules/intake/product';

test('splits dictated batches while preserving decimal commas and invalid entries', () => {
  const rows = productPhrases('1,5 ký gạo và ba lít sữa, hai hộp trứng\nthiếu số lượng')
    .map(parseProduct);
  assert.deepEqual(rows.slice(0, 3).map(({ amount, name }) => [amount, name]), [
    ['1,5', 'gạo'],
    ['3', 'sữa'],
    ['2', 'trứng'],
  ]);
  assert.ok(validateProduct(rows[3]));
});

test('spoken template and recognized digits produce the same fields', () => {
  for (const line of [example, '12 hộp cơm gà.', 'Nhập kho 12 hộp cơm gà']) {
    assert.deepEqual(parseProduct(line), { amount: '12', unit: 'hộp', name: 'cơm gà' });
  }
});
test('spoken quantities and attached units', () => {
  for (const [input, amount, unit, name] of [
    ['một phẩy năm ký chả lụa', '1,5', 'kg', 'chả lụa'],
    ['250g bánh quy', '250', 'g', 'bánh quy'],
    ['hai trăm hai mươi lăm suất cơm', '225', 'suất', 'cơm'],
    ['nửa lít súp', '0,5', 'lít', 'súp'],
    ['2,5kg bánh mì', '2,5', 'kg', 'bánh mì'],
    ['hai mươi mốt phần bánh flan', '21', 'phần', 'bánh flan'],
  ]) {
    const row = parseProduct(input);
    assert.deepEqual(row, { amount, unit, name });
    assert.equal(validateProduct(row), undefined);
  }
});
test('blocks missing fields, zero and combined entries', () => {
  for (const line of [
    'cơm',
    'hai hộp',
    'hộp cơm',
    'không hộp cơm',
    '-2 hộp cơm',
    '2 hộp cơm và ba ly sữa',
    'hai cơm gà',
    '2 hộp cơm. 3 ly sữa',
    '2 hộp cơm\n3 ly sữa',
  ])
    assert.ok(validateProduct(parseProduct(line)), line);
  assert.deepEqual(normalizeProduct({ amount: '1.5', unit: 'Ký', name: ' Giò ' }), {
    amount: '1,5',
    unit: 'kg',
    name: 'Giò',
  });
});
