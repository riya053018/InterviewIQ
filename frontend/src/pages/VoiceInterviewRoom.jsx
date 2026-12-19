import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  RotateCcw,
  Send,
  ArrowRight,
  Flag,
  CheckCircle2,
  Settings2,
  Info,
  Keyboard,
} from 'lucide-react';
import {
  getInterviewDetails,
  submitInterviewAnswer,
  evaluateInterviewAnswer,
  requestNextQuestion,
  completeInterview,
} from '../services/api.js';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.js';
import QuestionCard from '../components/QuestionCard.jsx';
import InterviewTimer from '../components/InterviewTimer.jsx';
import InterviewProgress from '../components/InterviewProgress.jsx';
import EvaluationCard from '../components/EvaluationCard.jsx';
import FollowUpQuestion from '../components/FollowUpQuestion.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const LANGUAGES = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-IN', label: 'English (India)' },
  { value: 'en-GB', label: 'English (UK)' },
];

export default function VoiceInterviewRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const generationSource = location.state?.generationSource || null;
  const fallbackReason = location.state?.fallbackReason || null;

  const [loading, setLoading] = useState(true);
  const [interview, setInterview] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [followUpBanner, setFollowUpBanner] = useState(null);
  const [error, setError] = useState('');

  // Voice settings
  const [narrationEnabled, setNarrationEnabled] = useState(true);
  const [autoNarrate, setAutoNarrate] = useState(true);
  const [language, setLanguage] = useState('en-US');
  const [manualFallback, setManualFallback] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const questionStartRef = useRef(Date.now());
  const timeoutHandledRef = useRef(false);
  const lastNarratedQuestionIdRef = useRef(null);

  const tts = useSpeechSynthesis();
  const stt = useSpeechRecognition({
    language,
    onTranscriptChange: (text) => setAnswerText(text),
  });

  const loadInterview = useCallback(async () => {
    try {
      const data = await getInterviewDetails(id);
      setInterview(data.interview);
      setQuestions(data.questions || []);

      if (data.interview.status === 'completed') {
        navigate(`/interview/${id}/report`, { replace: true });
        return;
      }

      const firstPendingIndex = (data.questions || []).findIndex(
        (q) => !q.answer || !q.evaluation
      );
      setCurrentIndex(firstPendingIndex >= 0 ? firstPendingIndex : 0);
      questionStartRef.current = Date.now();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load voice interview session.');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    loadInterview();
  }, [loadInterview]);

  const currentQuestion = questions[currentIndex] || null;
  const answeredCount = questions.filter((q) => Boolean(q.answer)).length;

  // Auto-narrate when question changes (if enabled)
  useEffect(() => {
    if (
      currentQuestion &&
      narrationEnabled &&
      autoNarrate &&
      tts.isSupported &&
      !currentQuestion.answer &&
      lastNarratedQuestionIdRef.current !== currentQuestion.questionId
    ) {
      lastNarratedQuestionIdRef.current = currentQuestion.questionId;
      tts.speak(currentQuestion.questionText, language);
    }
  }, [currentQuestion, narrationEnabled, autoNarrate, language, tts]);

  const handleEndInterview = useCallback(async () => {
    if (ending) return;
    tts.stop();
    if (stt.listening) stt.stop();
    setEnding(true);
    setError('');
    try {
      await completeInterview(id);
      navigate(`/interview/${id}/report`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to complete interview.');
      setEnding(false);
    }
  }, [ending, id, navigate, stt, tts]);

  const handleTimeout = useCallback(() => {
    if (timeoutHandledRef.current || !interview || interview.status === 'completed') {
      return;
    }
    timeoutHandledRef.current = true;
    handleEndInterview();
  }, [interview, handleEndInterview]);

  const handleSubmitAnswer = async (e) => {
    e?.preventDefault();
    if (!currentQuestion || submitting) return;

    if (stt.listening) {
      stt.stop();
    }
    tts.stop();

    const trimmed = answerText.trim();
    if (!trimmed) {
      setError(
        'Your transcribed answer is empty. Please speak clearly or type your answer before submitting.'
      );
      return;
    }

    setError('');
    setSubmitting(true);
    const responseTimeSeconds = Math.max(
      1,
      Math.round((Date.now() - questionStartRef.current) / 1000)
    );

    try {
      let savedAnswer = currentQuestion.answer;
      if (!savedAnswer) {
        const answerRes = await submitInterviewAnswer(id, {
          questionId: currentQuestion.questionId,
          answerText: trimmed,
          responseTimeSeconds,
        });
        savedAnswer = answerRes.answer;
      }

      const evalRes = await evaluateInterviewAnswer(id, {
        questionId: currentQuestion.questionId,
      });

      setQuestions((prev) =>
        prev.map((q) =>
          q.questionId === currentQuestion.questionId
            ? { ...q, answer: savedAnswer, evaluation: evalRes.evaluation }
            : q
        )
      );
      setAnswerText('');
    } catch (err) {
      // Preserve answerText so candidate never loses their transcribed/typed response!
      setError(
        err.response?.data?.message ||
          'Failed to submit or evaluate your answer. Your answer is preserved — please retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextQuestion = async () => {
    if (!currentQuestion || advancing) return;
    tts.stop();
    if (stt.listening) stt.stop();
    setError('');
    setAdvancing(true);
    setFollowUpBanner(null);

    try {
      const res = await requestNextQuestion(id, {
        currentQuestionId: currentQuestion.questionId,
      });

      if (res.action === 'completed') {
        navigate(`/interview/${id}/report`, { replace: true });
        return;
      }

      if (res.questions) {
        setQuestions((prev) => {
          const prevMap = new Map(prev.map((q) => [q.questionId, q]));
          return res.questions.map((q) => ({
            ...q,
            answer: prevMap.get(q.questionId)?.answer || null,
            evaluation: prevMap.get(q.questionId)?.evaluation || null,
          }));
        });
      }

      if (res.action === 'follow_up' && res.nextQuestion) {
        setFollowUpBanner({
          reason: res.decisionReason,
          followUpType: res.followUpType,
        });
      }

      if (res.nextQuestion) {
        const list = res.questions || questions;
        const nextIdx = list.findIndex(
          (q) => q.questionId === res.nextQuestion.questionId
        );
        if (nextIdx >= 0) setCurrentIndex(nextIdx);
      }

      setAnswerText('');
      questionStartRef.current = Date.now();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load the next question.');
    } finally {
      setAdvancing(false);
    }
  };

  const getVoiceStatusBadge = () => {
    if (submitting) {
      return { label: 'Evaluating answer', classes: 'bg-indigo-100 text-indigo-800' };
    }
    if (stt.listening) {
      return { label: 'Listening...', classes: 'bg-red-100 text-red-700 animate-pulse' };
    }
    if (stt.processing) {
      return { label: 'Processing speech...', classes: 'bg-amber-100 text-amber-800' };
    }
    if (answerText.trim()) {
      return { label: 'Answer transcribed', classes: 'bg-emerald-100 text-emerald-800' };
    }
    return { label: 'Ready to speak', classes: 'bg-slate-100 text-slate-700' };
  };

  if (loading) {
    return <LoadingSpinner label="Entering Voice Interview Room..." />;
  }

  if (!interview) {
    return <ErrorMessage message={error || 'Interview not found.'} />;
  }

  const voiceStatus = getVoiceStatusBadge();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header & Timer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700">
                Voice Mode
              </span>
              <h1 className="text-lg font-bold text-slate-900">
                {interview.jobRole} • {interview.interviewType}
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {interview.experienceLevel} • Difficulty: {interview.difficulty}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <InterviewTimer
              startedAt={interview.startedAt}
              durationMinutes={interview.durationMinutes}
              onTimeout={handleTimeout}
              stopped={interview.status === 'completed'}
            />
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Voice Settings
            </button>
            <button
              type="button"
              onClick={handleEndInterview}
              disabled={ending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" />
              {ending ? 'Ending...' : 'End Interview'}
            </button>
          </div>
        </div>

        <div className="mt-4">
          <InterviewProgress
            answeredCount={answeredCount}
            totalQuestions={questions.length}
          />
        </div>
      </div>

      {/* Voice Settings Drawer */}
      {showSettings && (
        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={narrationEnabled}
              onChange={(e) => {
                setNarrationEnabled(e.target.checked);
                if (!e.target.checked) tts.stop();
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Enable Question Narration (Text-to-Speech)
          </label>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={autoNarrate}
              disabled={!narrationEnabled}
              onChange={(e) => setAutoNarrate(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Auto-Read New Questions Aloud
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-600">
              Speech Recognition Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={manualFallback}
              onChange={(e) => setManualFallback(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Manual Typing Fallback Mode
          </label>
        </div>
      )}

      <ErrorMessage message={error || stt.error} />

      {generationSource === 'fallback' && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            <span className="font-semibold">Local Fallback Questions Active:</span>{' '}
            Gemini AI was unavailable ({fallbackReason || 'service error'}), so structured
            role-based questions from the local question bank were generated.
          </div>
        </div>
      )}

      {followUpBanner && (
        <FollowUpQuestion
          reason={followUpBanner.reason}
          followUpType={followUpBanner.followUpType}
        />
      )}

      {currentQuestion && (
        <>
          <QuestionCard
            question={currentQuestion}
            index={currentIndex}
            total={questions.length}
          />

          {/* Narration & Microphone Controls */}
          {!currentQuestion.answer && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {narrationEnabled && tts.isSupported && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          tts.speaking
                            ? tts.stop()
                            : tts.speak(currentQuestion.questionText, language)
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {tts.speaking ? (
                          <>
                            <VolumeX className="h-4 w-4 text-red-600" />
                            Stop Reading
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-4 w-4 text-blue-600" />
                            Read Question Aloud
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => tts.speak(currentQuestion.questionText, language)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Repeat
                      </button>
                    </>
                  )}
                </div>

                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${voiceStatus.classes}`}
                >
                  {voiceStatus.label}
                </span>
              </div>

              {!stt.isSupported && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <Keyboard className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    Speech recognition is not supported in this browser. Please use Chrome
                    or Edge for voice input, or type your answer manually below.
                  </span>
                </div>
              )}

              {stt.isSupported && !manualFallback && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  {!stt.listening ? (
                    <button
                      type="button"
                      onClick={() => {
                        tts.stop();
                        stt.start(answerText);
                      }}
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Mic className="h-4 w-4" />
                      Start Speaking
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stt.stop}
                      className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
                    >
                      <Square className="h-4 w-4" />
                      Stop Recording
                    </button>
                  )}

                  <span className="text-xs text-slate-500">
                    {stt.listening
                      ? 'Speak clearly — your words appear below in real time.'
                      : 'Click Start Speaking, or edit the transcribed text directly below.'}
                  </span>
                </div>
              )}

              {/* Editable Transcribed Answer Box */}
              <form onSubmit={handleSubmitAnswer} className="space-y-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="voice-answer-box"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Transcribed / Written Answer (Editable)
                  </label>
                  <span className="text-xs text-slate-500">
                    {answerText.trim().length} characters
                  </span>
                </div>
                <textarea
                  id="voice-answer-box"
                  rows={6}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  disabled={submitting}
                  placeholder="Your spoken answer will appear here in real time, or you can type directly..."
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm leading-relaxed text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting || !answerText.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? 'Evaluating Answer...' : 'Submit Answer'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {currentQuestion.answer && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wide text-emerald-700">
                  Submitted Answer
                </span>
                <span className="text-slate-500">
                  Time taken: {currentQuestion.answer.responseTimeSeconds}s
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                {currentQuestion.answer.answerText}
              </p>
            </div>
          )}

          {submitting && (
            <LoadingSpinner label="Gemini AI is evaluating your answer..." />
          )}

          {currentQuestion.evaluation && (
            <div className="space-y-4">
              <EvaluationCard evaluation={currentQuestion.evaluation} />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  disabled={advancing}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {advancing ? (
                    'Preparing Next Step...'
                  ) : currentIndex + 1 >= questions.length &&
                    currentQuestion.isFollowUp ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Finish Interview
                    </>
                  ) : (
                    <>
                      Next Question
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
