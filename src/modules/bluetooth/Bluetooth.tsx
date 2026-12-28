import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppState,
  Modal,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import type { BleManager, Device, Subscription } from 'react-native-ble-plx';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../ui/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Context = createContext({ connected: false, open: () => {} });
const name = (d: Device) => d.localName || d.name || 'Thiết bị BLE';
const preferred = (d: Device) => /esp[-_ ]?32|microkitchen/i.test(name(d));
async function permitted() {
  if (Platform.OS !== 'android') return true;
  const p = PermissionsAndroid.PERMISSIONS;
  const keys =
    Number(Platform.Version) >= 31
      ? [p.BLUETOOTH_SCAN, p.BLUETOOTH_CONNECT]
      : [p.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(keys);
  return keys.every((k) => result[k] === PermissionsAndroid.RESULTS.GRANTED);
}

export function BluetoothButton() {
  const { connected, open } = useContext(Context);
  const { color, palette } = useTheme();
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={'Bluetooth ESP32, ' + (connected ? 'đã kết nối' : 'chưa kết nối')}
      style={{
        height: 44,
        width: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color.track,
      }}
    >
      <Ionicons name="bluetooth" size={24} color={connected ? palette[0] : color.text} />
    </Pressable>
  );
}

export function BluetoothProvider({ children }: { children: ReactNode }) {
  const { ui, color } = useTheme();
  const inset = useSafeAreaInsets();
  const [visible, show] = useState(false);
  const [devices, list] = useState<Device[]>([]);
  const [active, setActive] = useState<Device>();
  const [message, status] = useState('Bật BLE trên ESP32 rồi quét thiết bị gần đây.');
  const [phase, set] = useState<'idle' | 'scan' | 'busy'>('idle');
  const manager = useRef<BleManager | null>(null);
  const listener = useRef<Subscription | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scanId = useRef(0);
  const scanning = useRef(false);
  function stop() {
    if (!scanning.current) return;
    scanning.current = false;
    scanId.current++;
    clearTimeout(timer.current);
    set('idle');
    status('Đã dừng quét. Chọn thiết bị theo tên hoặc mã.');
    return manager.current?.stopDeviceScan().catch(() => {});
  }
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') void stop();
    });
    return () => {
      sub.remove();
      scanId.current++;
      clearTimeout(timer.current);
      listener.current?.remove();
      void manager.current?.destroy();
      manager.current = null;
    };
  }, []);
  async function scan() {
    if (scanning.current || active || phase === 'busy') return;
    if (!NativeModules.BlePlx) {
      status('Cần bản cài iOS hoặc Android có Bluetooth. Expo Go chưa hỗ trợ.');
      return;
    }
    const id = ++scanId.current;
    scanning.current = true;
    set('scan');
    list([]);
    status('Đang kiểm tra Bluetooth…');
    try {
      const allowed = await permitted();
      if (id !== scanId.current) return;
      if (!allowed) {
        stop();
        status('Hãy cấp quyền Bluetooth hoặc vị trí trong Cài đặt.');
        return;
      }
      const ble = (manager.current ??= new (
        require('react-native-ble-plx') as typeof import('react-native-ble-plx')
      ).BleManager());
      let state = await ble.state();
      for (
        let i = 0;
        i < 20 && (state === 'Unknown' || state === 'Resetting') && id === scanId.current;
        i++
      ) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        state = await ble.state();
      }
      if (id !== scanId.current) return;
      if (state !== 'PoweredOn') {
        stop();
        status(
          state === 'Unauthorized'
            ? 'Hãy cho phép Bluetooth trong Cài đặt.'
            : state === 'Unsupported'
              ? 'Thiết bị không hỗ trợ BLE.'
              : 'Hãy bật Bluetooth rồi quét lại.',
        );
        return;
      }
      status('Đang quét… Chọn đúng ESP32 của bạn.');
      timer.current = setTimeout(() => {
        if (id === scanId.current) {
          stop();
          status('Quét xong. Nếu chưa thấy ESP32, kiểm tra chế độ phát BLE.');
        }
      }, 12000);
      await ble.startDeviceScan(null, null, (error, d) => {
        if (id !== scanId.current) return;
        if (error) {
          stop();
          status('Không quét được. Kiểm tra quyền và Bluetooth.');
          return;
        }
        if (!d || d.isConnectable === false) return;
        list((old) =>
          [...old.filter((x) => x.id !== d.id), d].sort(
            (a, b) => Number(preferred(b)) - Number(preferred(a)),
          ),
        );
      });
    } catch {
      if (id === scanId.current) {
        stop();
        status('Không thể bắt đầu quét Bluetooth.');
      }
    }
  }
  async function connect(d: Device) {
    if (phase === 'busy') return;
    const stopping = stop();
    set('busy');
    status('Đang kết nối với ' + name(d) + '…');
    await stopping;
    let linked = false;
    try {
      const device = await d.connect({ timeout: 12000 });
      linked = true;
      listener.current = device.onDisconnected(() => {
        listener.current?.remove();
        listener.current = null;
        setActive(undefined);
        status('Đã ngắt kết nối.');
      });
      await device.discoverAllServicesAndCharacteristics();
      if (!(await device.isConnected())) throw Error();
      setActive(device);
      list([]);
      status('Đã kết nối BLE và tìm thấy dịch vụ GATT.');
    } catch {
      listener.current?.remove();
      listener.current = null;
      if (linked) await d.cancelConnection().catch(() => {});
      status('Kết nối thất bại. Kiểm tra ESP32 và thử lại.');
    } finally {
      set('idle');
    }
  }
  async function disconnect() {
    if (!active) return;
    set('busy');
    try {
      await active.cancelConnection();
      listener.current?.remove();
      listener.current = null;
      setActive(undefined);
      status('Đã ngắt kết nối.');
    } catch {
      status('Không ngắt được kết nối. Hãy thử lại.');
    } finally {
      set('idle');
    }
  }
  function close() {
    void stop();
    show(false);
  }
  return (
    <Context.Provider value={{ connected: !!active, open: () => show(true) }}>
      {children}
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={close}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: color.group,
            padding: 18,
            paddingTop: Math.max(24, inset.top),
            paddingBottom: 24 + inset.bottom,
            gap: 16,
          }}
        >
          <View style={ui.between}>
            <Text style={[ui.heading, { marginLeft: 0 }]}>Bluetooth ESP32</Text>
            <Pressable onPress={close} hitSlop={12}>
              <Text style={ui.link}>Xong</Text>
            </Pressable>
          </View>
          <Text accessibilityLiveRegion="polite" style={ui.muted}>
            {message}
          </Text>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            {(active ? [active] : devices).map((d) => (
              <Pressable
                key={d.id}
                disabled={!!active || phase === 'busy'}
                onPress={() => connect(d)}
                style={[ui.card, ui.row]}
              >
                <Ionicons
                  name={active ? 'checkmark-circle' : 'hardware-chip-outline'}
                  size={24}
                  color={color.blue}
                />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={ui.body}>{name(d)}</Text>
                  <Text selectable style={ui.muted}>
                    {d.id}
                  </Text>
                </View>
                {!active && <Text style={ui.link}>Kết nối</Text>}
              </Pressable>
            ))}
          </ScrollView>
          <Text style={ui.muted}>
            Kết nối BLE chỉ kiểm tra thiết bị. Cảnh báo vẫn lấy dữ liệu từ Firebase.
          </Text>
          <Pressable
            disabled={phase === 'busy'}
            style={[ui.primary, { opacity: phase === 'busy' ? 0.5 : 1 }]}
            onPress={() => (active ? disconnect() : phase === 'scan' ? stop() : scan())}
          >
            <Text style={ui.primaryText}>
              {active
                ? 'Ngắt kết nối'
                : phase === 'scan'
                  ? 'Dừng quét'
                  : phase === 'busy'
                    ? 'Đang xử lý…'
                    : 'Quét thiết bị'}
            </Text>
          </Pressable>
        </View>
      </Modal>
    </Context.Provider>
  );
}
