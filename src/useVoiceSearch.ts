import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Keyboard } from 'react-native';
import { useEffect, useRef, useState } from 'react';

// Keep typed search available in clients without the native speech module.
const speech = requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>('ExpoSpeechRecognition');

export function useVoiceSearch(enabled = true) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [pending, setPending] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    if (!enabled || !speech) return;
    const result = speech.addListener('result', (event) => {
      const text = event.results[0]?.transcript;
      if (text) setQuery(text);
    });
    const end = speech.addListener('end', () => setListening(false));
    const failure = speech.addListener('error', (event) => {
      setListening(false);
      if (event.error !== 'aborted')
        setError('Không nhận được giọng nói. Hãy thử lại hoặc nhập bằng tay.');
    });
    return () => {
      mounted.current = false;
      result.remove();
      end.remove();
      failure.remove();
      speech.abort();
    };
  }, [enabled]);

  async function toggle() {
    if (pending) return;
    Keyboard.dismiss();
    setError('');
    if (!speech) {
      setError('Cần bản cài đặt có hỗ trợ nhận dạng giọng nói. Bạn vẫn có thể gõ trực tiếp.');
      return;
    }
    try {
      if (listening) return speech.stop();
      if (!speech.isRecognitionAvailable()) {
        setError('Thiết bị chưa hỗ trợ nhận dạng giọng nói.');
        return;
      }
      setPending(true);
      const permission = await speech.requestPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        setError('Hãy cấp quyền micrô và nhận dạng giọng nói trong Cài đặt.');
        return;
      }
      setListening(true);
      speech.start({ lang: 'vi-VN', interimResults: true, continuous: false });
    } catch {
      setListening(false);
      setError('Không thể bật micrô. Hãy thử lại.');
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  function edit(text: string) {
    setError('');
    setQuery(text);
  }

  return { query, edit, error, listening, pending, toggle };
}
