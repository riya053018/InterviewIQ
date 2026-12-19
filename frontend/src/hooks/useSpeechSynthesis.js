import { useCallback, useEffect, useState } from 'react';

/**
 * Custom hook wrapping browser SpeechSynthesis for reading interview questions aloud
 * without overlapping audio.
 */
export function useSpeechSynthesis() {
  const isSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [isSupported]);

  const speak = useCallback(
    (text, lang = 'en-US') => {
      if (!isSupported || !text) return;
      // Prevent overlapping speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 0.98;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [isSupported]
  );

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  return {
    isSupported,
    speaking,
    speak,
    stop,
  };
}
