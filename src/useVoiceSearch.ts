import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Keyboard } from 'react-native';
import { useEffect, useRef, useState } from 'react';

// Keep typed search available in clients without the native speech module.
const speech = requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>('ExpoSpeechRecognition');

export function useVoiceSearch(enabled = true, monitorVolume = false) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [pending, setPending] = useState(false);
  const [volume, setVolume] = useState(0);
  const session = useRef<{ pending: boolean; listening: boolean } | null>(null);

  useEffect(() => {
    if (!enabled || !speech) {
      setPending(false);
      setListening(false);
      setVolume(0);
      setError('');
      return;
    }
    const current = { pending: false, listening: false };
    session.current = current;
    function finish() {
      current.listening = false;
      setListening(false);
      setVolume(0);
    }
    const result = speech.addListener('result', (event) => {
      if (!current.listening) return;
      const text = event.results[0]?.transcript;
      if (text) setQuery(text);
    });
    const end = speech.addListener('end', finish);
    const levels = monitorVolume ? speech.addListener('volumechange', ({ value }) => {
      if (current.listening) setVolume(Math.min(1, Math.max(0, value / 10)));
    }) : undefined;
    const failure = speech.addListener('error', (event) => {
      if (!current.listening) return;
      finish();
      if (event.error !== 'aborted')
        setError('Không nhận được giọng nói. Hãy thử lại hoặc nhập bằng tay.');
    });
    return () => {
      session.current = null;
      result.remove();
      end.remove();
      levels?.remove();
      failure.remove();
      if (current.listening) speech.abort();
    };
  }, [enabled, monitorVolume]);

  async function toggle() {
    if (!enabled) return;
    Keyboard.dismiss();
    setError('');
    if (!speech) {
      setError(
        'Mic trong app cần bản cài riêng của MicroKitchen. Bạn có thể chạm vào ô nhập và dùng nút mic trên bàn phím nếu có.',
      );
      return;
    }
    const current = session.current;
    if (!current || current.pending) return;
    try {
      if (current.listening) return speech.stop();
      if (!speech.isRecognitionAvailable()) {
        setError('Thiết bị chưa hỗ trợ nhận dạng giọng nói.');
        return;
      }
      current.pending = true;
      setPending(true);
      const permission = await speech.requestPermissionsAsync();
      if (session.current !== current) return;
      if (!permission.granted) {
        setError('Hãy cấp quyền micrô và nhận dạng giọng nói trong Cài đặt.');
        return;
      }
      current.listening = true;
      setListening(true);
      setVolume(0);
      speech.start({
        lang: 'vi-VN',
        interimResults: true,
        continuous: false,
        volumeChangeEventOptions: { enabled: monitorVolume, intervalMillis: 80 },
      });
    } catch {
      if (session.current === current) {
        current.listening = false;
        setListening(false);
        setError('Không thể bật micrô. Hãy thử lại.');
      }
    } finally {
      current.pending = false;
      if (session.current === current) setPending(false);
    }
  }

  function edit(text: string) {
    setError('');
    setQuery(text);
  }

  return { query, edit, error, listening, pending, toggle, volume };
}
