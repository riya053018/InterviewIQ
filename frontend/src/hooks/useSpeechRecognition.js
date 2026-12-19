import { useCallback, useEffect, useRef, useState } from 'react';

const SPEECH_ERROR_MESSAGES = {
  'not-allowed':
    'Microphone permission was denied. Please allow microphone access in your browser settings or use manual typing.',
  'service-not-allowed':
    'Speech recognition service is blocked by your browser. You can type your answer manually below.',
  'audio-capture':
    'No microphone was detected. Please connect a microphone or use manual typing.',
  'no-speech':
    'No speech was detected. Please speak clearly into your microphone and try again.',
  network:
    'A network error interrupted speech recognition. Please check your connection or type your answer.',
  aborted: 'Speech recognition was stopped.',
};

/**
 * Custom hook wrapping the browser Web Speech API (SpeechRecognition)
 * with graceful fallback for unsupported browsers and permission errors.
 */
export function useSpeechRecognition({ language = 'en-US', onTranscriptChange } = {}) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const isSupported = Boolean(SpeechRecognition);
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const manualStopRef = useRef(false);

  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState('');

  const stop = useCallback(() => {
    manualStopRef.current = true;
    if (recognitionRef.current) {
      setProcessing(true);
      try {
        recognitionRef.current.stop();
      } catch {
        setListening(false);
        setProcessing(false);
      }
    }
  }, []);

  const start = useCallback(
    (initialText = '') => {
      if (!SpeechRecognition) {
        setError(
          'Your browser does not support Web Speech API voice recognition. Please use Chrome/Edge or type your answer manually.'
        );
        return;
      }

      setError('');
      manualStopRef.current = false;
      finalTranscriptRef.current = initialText ? `${initialText.trim()} ` : '';
      setInterimText('');

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = language;
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onstart = () => {
          setListening(true);
          setProcessing(false);
        };

        recognition.onresult = (event) => {
          let interim = '';
          let finalAddition = '';

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const text = result[0]?.transcript || '';
            if (result.isFinal) {
              finalAddition += `${text} `;
            } else {
              interim += text;
            }
          }

          if (finalAddition) {
            finalTranscriptRef.current += finalAddition;
          }

          setInterimText(interim);
          const combined = `${finalTranscriptRef.current}${interim}`.trim();
          onTranscriptChange?.(combined);
        };

        recognition.onerror = (event) => {
          const msg =
            SPEECH_ERROR_MESSAGES[event.error] ||
            'Speech recognition stopped unexpectedly. You can edit or type your answer manually.';
          if (event.error !== 'aborted') {
            setError(msg);
          }
          setListening(false);
          setProcessing(false);
        };

        recognition.onend = () => {
          setListening(false);
          setProcessing(false);
          setInterimText('');
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setError('Unable to start microphone recording. Please check browser permissions.');
        setListening(false);
        setProcessing(false);
      }
    },
    [SpeechRecognition, language, onTranscriptChange]
  );

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  return {
    isSupported,
    listening,
    processing,
    interimText,
    error,
    clearError: () => setError(''),
    start,
    stop,
  };
}
