import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Mic,
  Square,
  Send,
  Trash2,
  Pencil,
  Keyboard,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { transcribeInterviewAudio } from '../services/api.js';

const SPEECH_ERROR_MESSAGES = {
  'not-allowed':
    'Microphone permission was denied. Please allow microphone access in your browser settings or switch to text answer.',
  'service-not-allowed':
    'Speech recognition service is blocked by your browser. You can switch to text answer below.',
  'audio-capture':
    'No microphone was detected. Please connect a microphone or switch to text answer.',
  'no-speech':
    'No speech was detected. Please speak clearly into your microphone and try again.',
  network:
    'A network error interrupted speech recognition. Please check your connection and try again.',
};

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const VoiceAnswerInput = forwardRef(function VoiceAnswerInput(
  {
    interviewId,
    value,
    onChange,
    onSubmit,
    disabled,
    submitting,
    submittedAnswer,
    defaultMode = 'voice',
    allowTextFallback = true,
    speechLanguage = 'en-US',
  },
  ref
) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const hasWebSpeech = Boolean(SpeechRecognition);

  const [mode, setMode] = useState(defaultMode); // 'voice' | 'text'

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);
  const [voiceState, setVoiceState] = useState('ready'); // 'ready' | 'listening' | 'processing' | 'transcribed' | 'error'
  const [voiceError, setVoiceError] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const durationTimerRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const activeSessionRef = useRef(false);

  const stopMediaResources = useCallback(() => {
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopAllRecording = useCallback(() => {
    activeSessionRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore if already stopped
      }
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    } else {
      stopMediaResources();
    }
  }, [stopMediaResources]);

  useImperativeHandle(
    ref,
    () => ({
      stopRecording: stopAllRecording,
    }),
    [stopAllRecording]
  );

  // Sync transcribed state if value already exists
  useEffect(() => {
    if (voiceState === 'ready' && value.trim()) {
      setVoiceState('transcribed');
    } else if (voiceState === 'transcribed' && !value.trim()) {
      setVoiceState('ready');
    }
  }, [value, voiceState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      activeSessionRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      stopMediaResources();
    };
  }, [stopMediaResources]);

  const startWaveformMonitor = (stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      audioCtxRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const update = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        rafRef.current = requestAnimationFrame(update);
      };
      update();
    } catch {
      // Non-blocking: waveform animation still works via CSS pulse
    }
  };

  const handleStartSpeaking = async () => {
    if (activeSessionRef.current || disabled || submitting) return;

    setVoiceError('');
    setInterimText('');
    setIsEditing(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceState('error');
      setVoiceError(
        'Microphone access is not available in this browser. Please switch to text answer.'
      );
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setVoiceState('error');
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setVoiceError(SPEECH_ERROR_MESSAGES['not-allowed']);
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setVoiceError(SPEECH_ERROR_MESSAGES['audio-capture']);
      } else {
        setVoiceError(
          'Unable to access microphone. Please check your device settings or switch to text answer.'
        );
      }
      return;
    }

    activeSessionRef.current = true;
    mediaStreamRef.current = stream;
    setRecordingSeconds(0);
    setVoiceState('listening');
    startWaveformMonitor(stream);

    durationTimerRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);

    // Path A: Native Browser Web Speech API (Live streaming transcription)
    if (hasWebSpeech) {
      finalTranscriptRef.current = value.trim() ? `${value.trim()} ` : '';

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = speechLanguage || 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let interim = '';
          let finalAddition = '';

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            const text = res[0]?.transcript || '';
            if (res.isFinal) {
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
          onChange(combined);
        };

        recognition.onerror = (event) => {
          if (event.error === 'aborted') return;
          const msg =
            SPEECH_ERROR_MESSAGES[event.error] ||
            'Speech recognition encountered an error. Please try again.';
          setVoiceError(msg);
          setVoiceState('error');
          activeSessionRef.current = false;
          stopMediaResources();
        };

        recognition.onend = () => {
          activeSessionRef.current = false;
          setInterimText('');
          stopMediaResources();
          setVoiceState((prev) => {
            if (prev === 'error') return 'error';
            return finalTranscriptRef.current.trim() ? 'transcribed' : 'ready';
          });
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        activeSessionRef.current = false;
        stopMediaResources();
        setVoiceState('error');
        setVoiceError('Failed to start speech recognition. Please try again.');
      }
      return;
    }

    // Path B: MediaRecorder + Gemini Audio Transcription Fallback for unsupported browsers
    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        activeSessionRef.current = false;
        stopMediaResources();
        setVoiceState('processing');

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        if (blob.size < 200) {
          setVoiceState('error');
          setVoiceError('Recorded audio was empty. Please speak clearly and try again.');
          return;
        }

        try {
          const formData = new FormData();
          formData.append('audio', blob, 'answer.webm');
          const res = await transcribeInterviewAudio(interviewId, formData);
          const merged = value.trim()
            ? `${value.trim()} ${res.transcript}`.trim()
            : res.transcript;
          onChange(merged);
          setVoiceState('transcribed');
        } catch (err) {
          setVoiceState('error');
          setVoiceError(
            err.response?.data?.message ||
              'Failed to transcribe recorded audio. You can retry or switch to text answer.'
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
    } catch {
      activeSessionRef.current = false;
      stopMediaResources();
      setVoiceState('error');
      setVoiceError('Audio recording is not supported in this browser. Please switch to text answer.');
    }
  };

  const handleStopRecording = () => {
    setVoiceState('processing');
    stopAllRecording();
  };

  const handleClear = () => {
    stopAllRecording();
    finalTranscriptRef.current = '';
    setInterimText('');
    setVoiceError('');
    setRecordingSeconds(0);
    setIsEditing(false);
    onChange('');
    setVoiceState('ready');
  };

  if (submittedAnswer) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Your Submitted Answer
          </span>
          <span className="text-xs text-slate-500">
            Time taken: {submittedAnswer.responseTimeSeconds}s
          </span>
        </div>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
          {submittedAnswer.answerText}
        </p>
      </div>
    );
  }

  const stateBanner = (() => {
    if (submitting) {
      return {
        text: 'Evaluating your answer with Gemini AI...',
        classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        icon: <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />,
      };
    }
    if (voiceState === 'listening') {
      return {
        text: 'Listening... Speak your answer.',
        classes: 'bg-red-50 text-red-800 border-red-200',
        icon: <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-ping" />,
      };
    }
    if (voiceState === 'processing') {
      return {
        text: 'Processing your speech...',
        classes: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: <Loader2 className="h-4 w-4 animate-spin text-amber-600" />,
      };
    }
    if (voiceState === 'error') {
      return {
        text: voiceError || 'Microphone error occurred. Please retry.',
        classes: 'bg-red-50 text-red-800 border-red-200',
        icon: <AlertCircle className="h-4 w-4 text-red-600" />,
      };
    }
    if (voiceState === 'transcribed' && value.trim()) {
      return {
        text: 'Answer transcribed. Review or edit below, then click Submit Answer.',
        classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
      };
    }
    return {
      text: 'Click Start Speaking to answer this question.',
      classes: 'bg-slate-50 text-slate-700 border-slate-200',
      icon: <Mic className="h-4 w-4 text-blue-600" />,
    };
  })();

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">
          {mode === 'voice' ? 'Voice Answer' : 'Written Answer'}
        </h3>

        {(allowTextFallback || mode === 'text') && (
          <button
            type="button"
            onClick={() => {
              if (mode === 'voice') {
                stopAllRecording();
                setMode('text');
              } else {
                setMode('voice');
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            {mode === 'voice' ? (
              <>
                <Keyboard className="h-3.5 w-3.5" />
                Prefer typing? Switch to text answer.
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                Switch back to voice answer
              </>
            )}
          </button>
        )}
      </div>

      {mode === 'voice' && (
        <>
          {/* State Banner */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${stateBanner.classes}`}
          >
            <div className="flex items-center gap-2.5">
              {stateBanner.icon}
              <span>{stateBanner.text}</span>
            </div>
            {(voiceState === 'listening' || recordingSeconds > 0) && (
              <span className="font-mono text-xs font-semibold">
                {formatDuration(recordingSeconds)}
              </span>
            )}
          </div>

          {!hasWebSpeech && (
            <p className="text-xs text-slate-500">
              Live Web Speech API is unavailable in this browser; audio will be recorded
              and transcribed automatically when you click Stop Recording.
            </p>
          )}

          {/* Prominent Microphone Control Area */}
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-6">
            <button
              type="button"
              onClick={
                voiceState === 'listening' ? handleStopRecording : handleStartSpeaking
              }
              disabled={disabled || submitting || voiceState === 'processing'}
              aria-label={
                voiceState === 'listening' ? 'Stop Recording' : 'Start Speaking'
              }
              className={`relative flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-all disabled:opacity-50 ${
                voiceState === 'listening'
                  ? 'bg-red-600 text-white ring-8 ring-red-100 hover:bg-red-700'
                  : 'bg-blue-600 text-white ring-8 ring-blue-100 hover:bg-blue-700 hover:scale-105'
              }`}
            >
              {voiceState === 'listening' ? (
                <Square className="h-7 w-7 fill-current" />
              ) : (
                <Mic className="h-8 w-8" />
              )}
            </button>

            {/* Audio Level Waveform Bars while listening */}
            {voiceState === 'listening' && (
              <div className="flex h-6 items-end gap-1" aria-hidden="true">
                {[0.3, 0.6, 1, 0.75, 0.45, 0.9, 0.5].map((scale, i) => {
                  const height = Math.max(
                    20,
                    Math.min(100, Math.round((audioLevel || 35) * scale))
                  );
                  return (
                    <span
                      key={i}
                      className="w-1.5 rounded-full bg-red-500 transition-all duration-100"
                      style={{ height: `${height}%` }}
                    />
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {voiceState !== 'listening' ? (
                <button
                  type="button"
                  onClick={handleStartSpeaking}
                  disabled={disabled || submitting || voiceState === 'processing'}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  <Mic className="h-4 w-4" />
                  {value.trim() ? 'Continue Speaking' : 'Start Speaking'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
                >
                  <Square className="h-4 w-4" />
                  Stop Recording
                </button>
              )}

              {value.trim() && voiceState !== 'listening' && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {isEditing ? 'Done Editing' : 'Edit Transcription'}
                  </button>

                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Answer
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Transcription Display / Editable Text Area */}
      {(mode === 'text' || value.trim() || isEditing || voiceState === 'listening') && (
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {mode === 'voice' ? 'Live Speech Transcription' : 'Your Written Answer'}
            </span>
            <span>{value.trim().length} characters</span>
          </div>

          {mode === 'voice' && !isEditing ? (
            <div className="min-h-[110px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
              {value || (
                <span className="italic text-slate-400">
                  Spoken words will appear here in real time...
                </span>
              )}
              {interimText && (
                <span className="text-slate-400"> {interimText}</span>
              )}
            </div>
          ) : (
            <textarea
              rows={5}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled || submitting}
              placeholder="Type or edit your answer here..."
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm leading-relaxed text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
            />
          )}

          <div className="flex justify-end gap-2">
            {mode === 'text' && value.trim() && (
              <button
                type="button"
                onClick={handleClear}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
            <button
              type="submit"
              disabled={
                disabled ||
                submitting ||
                voiceState === 'listening' ||
                voiceState === 'processing' ||
                !value.trim()
              }
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Evaluating Answer...' : 'Submit Answer'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
});

export default VoiceAnswerInput;
