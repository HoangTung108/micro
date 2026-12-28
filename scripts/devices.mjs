export function appleDevices(json) {
  return json.result.devices.flatMap(
    ({ deviceProperties: d, hardwareProperties: h, connectionProperties: c }) => {
      if (!h?.udid || !['iOS', 'iPadOS'].includes(h.platform)) return [];
      const ready =
        c?.pairingState === 'paired' &&
        ['connected', 'disconnected', 'available'].includes(c.tunnelState) &&
        c.transportType === 'wired' &&
        d.developerModeStatus !== 'disabled';
      return [
        {
          platform: 'ios',
          id: h.udid,
          name: d.name,
          ready,
          status: ready
            ? 'USB'
            : d.developerModeStatus === 'disabled'
              ? 'Cần Developer Mode'
              : c?.tunnelState === 'unavailable'
                ? 'Chưa kết nối'
                : c?.transportType === 'localNetwork'
                  ? 'Wi-Fi · cần cắm USB'
                  : 'Kiểm tra USB và Trust',
        },
      ];
    },
  );
}
export function androidDevices(output) {
  return output
    .trim()
    .split(/\r?\n/)
    .flatMap((line) => {
      const [id, state, ...properties] = line.trim().split(/\s+/);
      if (
        !id ||
        !['device', 'unauthorized', 'offline', 'no'].includes(state) ||
        id.includes(':') ||
        id.startsWith('emulator-') ||
        id.includes('_adb-tls-connect')
      )
        return [];
      const name =
        properties
          .find((p) => p.startsWith('model:'))
          ?.slice(6)
          .replaceAll('_', ' ') || 'Android';
      return [
        {
          platform: 'android',
          id,
          name,
          ready: state === 'device',
          status: state === 'device' ? 'USB' : state,
        },
      ];
    });
}
export function targets(devices, { device, all }) {
  const matches = devices.filter(
    (d) => d.ready && (!device || d.id === device || d.name.toLowerCase() === device.toLowerCase()),
  );
  if (!matches.length)
    throw Error('Không thấy thiết bị sẵn sàng. Cắm USB, mở khóa và xác nhận Trust hoặc USB debugging.');
  if (!all && matches.length > 1) throw Error('Có nhiều thiết bị. Dùng --device ID hoặc --all.');
  return matches;
}
