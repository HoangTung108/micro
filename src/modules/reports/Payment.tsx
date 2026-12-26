import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../ui/theme';
import { setReceiptPayment } from '../stock/store';
import type { Movement } from '../stock/ledger';
import { money } from './model';

export function Payment({ receipt }: { receipt: Movement }) {
  const { ui, color } = useTheme();
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (draft === undefined)
    return (
      <Pressable onPress={() => setDraft(receipt.paid?.toString() ?? '')}>
        <Text style={ui.link}>
          {receipt.paid === undefined ? 'Bổ sung tiền nhập' : money(receipt.paid) + ' · Sửa'}
        </Text>
      </Pressable>
    );
  const valid = /^\d{0,12}$/.test(draft);
  async function save() {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await setReceiptPayment(receipt.id, draft === '' ? undefined : Number(draft));
      setDraft(undefined);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Text style={ui.muted}>Tiền đã trả ngày nhập (đ). Để trống để bỏ khoản chi này.</Text>
      <TextInput
        style={ui.field}
        accessibilityLabel="Tiền đã trả ngày nhập"
        keyboardType="number-pad"
        value={draft}
        editable={!busy}
        onChangeText={setDraft}
      />
      {failed && <Text style={ui.muted}>Không lưu được khoản chi.</Text>}
      <View style={ui.between}>
        <Pressable disabled={busy} onPress={() => setDraft(undefined)}>
          <Text style={ui.muted}>Hủy</Text>
        </Pressable>
        <Pressable disabled={busy || !valid} onPress={save}>
          <Text style={valid ? ui.link : ui.muted}>Lưu tiền nhập</Text>
        </Pressable>
      </View>
    </View>
  );
}
