import test from 'node:test';
import assert from 'node:assert/strict';
import { appleDevices, androidDevices, targets } from '../scripts/devices.mjs';

const phone = (id, transportType, tunnelState = 'connected') => ({
  hardwareProperties: { udid: id, platform: 'iOS' },
  deviceProperties: { name: 'My Phone', developerModeStatus: 'enabled' },
  connectionProperties: { transportType, tunnelState, pairingState: 'paired' },
});
const apple = appleDevices({
  result: {
    devices: [phone('A', 'wired'), phone('B', 'localNetwork'), phone('C', 'wired', 'unavailable')],
  },
});
const android = androidDevices(
  'List of devices attached\nR5 device usb:1 model:Pixel_8 transport_id:2\nR6 unauthorized usb:2\nemulator-5554 device\n192.168.0.1:5555 device\nadb-R7-abc._adb-tls-connect._tcp device\n',
);
test('selects paired wired iPhone and skips offline and wireless devices', () => {
  assert.deepEqual(
    targets(apple, {}).map((d) => d.id),
    ['A'],
  );
  assert.throws(() => targets(apple, { device: 'C' }));
});
test('filters emulators, Wi-Fi and unauthorized Android devices', () => {
  assert.equal(android.length, 2);
  assert.equal(targets(android, { device: 'pixel 8' })[0].id, 'R5');
  assert.throws(() => targets(android, { device: 'R6' }));
});
test('multiple devices require explicit target or all', () => {
  const devices = [...apple, ...android];
  assert.throws(() => targets(devices, {}));
  assert.deepEqual(
    targets(devices, { all: true }).map((d) => d.id),
    ['A', 'R5'],
  );
  assert.equal(targets(devices, { device: 'R5' })[0].name, 'Pixel 8');
  assert.throws(() => targets([...devices, { ...apple[0], id: 'E' }], { device: 'My Phone' }));
});
