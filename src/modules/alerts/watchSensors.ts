import { onValue, ref } from 'firebase/database';
import { realtimeDatabase } from '../../firebase';
import { deviceId } from './telemetry';

export function watchSensors(update: (value: unknown, status: string) => void) {
  const database = realtimeDatabase();
  if (!database || !/^[a-zA-Z0-9_-]+$/.test(deviceId)) {
    update(null, 'Kiểm tra cấu hình Firebase và mã ESP32');
    return;
  }
  let connected = false;
  let received = false;
  let latest: unknown;
  let failure = '';
  function publish() {
    const status = !connected
      ? 'Đang kết nối lại Firebase…'
      : !received
        ? 'Đang chờ dữ liệu ESP32…'
        : latest == null
          ? 'Firebase đã kết nối · Chưa có dữ liệu ESP32'
          : 'Firebase đã kết nối';
    update(connected && !failure ? latest : null, failure || status);
  }
  const connection = onValue(ref(database, '.info/connected'), (snapshot) => {
    connected = snapshot.val() === true;
    publish();
  });
  const readings = onValue(
    ref(database, 'devices/' + deviceId + '/telemetry/latest'),
    (snapshot) => {
      received = true;
      latest = snapshot.val();
      publish();
    },
    (error) => {
      failure = /permission/i.test(error.message)
        ? 'Firebase từ chối quyền đọc ESP32'
        : 'Không đọc được dữ liệu ESP32';
      publish();
    },
  );
  return () => {
    connection();
    readings();
  };
}
