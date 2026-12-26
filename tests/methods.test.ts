import assert from 'node:assert/strict';
import { test } from 'node:test';
import { featureMethods } from '../src/modules/feature/methods';

test('all feature methods return empty lists locally', (t) => {
  const network = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected network request');
  });
  for (const list of Object.values(featureMethods)) {
    assert.deepEqual(list(), []);
  }
  assert.equal(network.mock.calls.length, 0);
});
