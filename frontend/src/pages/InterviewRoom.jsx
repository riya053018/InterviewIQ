import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Flag, CheckCircle2, Info } from 'lucide-react';
import {
  getInterviewDetails,
  getUserPreferences,
  submitInterviewAnswer,
  evaluateInterviewAnswer,
  requestNextQuestion,
  completeInterview,
} from '../services/api.js';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.js';
import { Volume2, VolumeX } from 'lucide-react';
import QuestionCard from '../components/QuestionCard.jsx';
import VoiceAnswerInput from '../components/VoiceAnswerInput.jsx';
import InterviewTimer from '../components/InterviewTimer.jsx';
import InterviewProgress from '../components/InterviewProgress.jsx';
import EvaluationCard from '../components/EvaluationCard.jsx';
import FollowUpQuestion from '../components/FollowUpQuestion.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function InterviewRoom() {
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
  const [voicePrefs, setVoicePrefs] = useState({
    voiceEnabled: true,
    autoReadQuestions: false,
    enableQuestionReadAloud: true,
    speechLanguage: 'en-US',
    preferredVoice: '',
    speechRate: 1.0,
    manualTypingFallback: true,
  });
  const [error, setError] = useState('');

  const questionStartRef = useRef(Date.now());
  const timeoutHandledRef = useRef(false);
  const voiceInputRef = useRef(null);
  const lastNarratedIdRef = useRef(null);
  const tts = useSpeechSynthesis();

  const loadInterview = useCallback(async () => {
    try {
      const data = await getInterviewDetails(id);
      setInterview(data.interview);
      setQuestions(data.questions || []);

      if (data.interview.status === 'completed') {
        navigate(`/interview/${id}/report`, { replace: true });
        return;
      }

      // Resume at the first unanswered or unevaluated question
      const firstPendingIndex = (data.questions || []).findIndex(
        (q) => !q.answer || !q.evaluation
      );
      setCurrentIndex(firstPendingIndex >= 0 ? firstPendingIndex : 0);
      questionStartRef.current = Date.now();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load interview session.');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    loadInterview();
    getUserPreferences()
      .then((res) => {
        if (res?.preferences) {
          setVoicePrefs({
            voiceEnabled: res.preferences.voiceEnabled ?? true,
            autoReadQuestions: res.preferences.autoReadQuestions ?? false,
            enableQuestionReadAloud: res.preferences.enableQuestionReadAloud ?? true,
            speechLanguage: res.preferences.speechLanguage || 'en-US',
            preferredVoice: res.preferences.preferredVoice || '',
            speechRate: Number(res.preferences.speechRate || 1.0),
            manualTypingFallback: res.preferences.manualTypingFallback ?? true,
          });
        }
      })
      .catch(() => {});
  }, [loadInterview]);

  const currentQuestion = questions[currentIndex] || null;
  const answeredCount = questions.filter((q) => Boolean(q.answer)).length;

  const speakCurrentQuestion = useCallback(() => {
    if (!currentQuestion || !tts.isSupported) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentQuestion.questionText);
    utterance.lang = voicePrefs.speechLanguage;
    utterance.rate = voicePrefs.speechRate;
    if (voicePrefs.preferredVoice) {
      const match = window.speechSynthesis
        .getVoices()
        .find((v) => v.name === voicePrefs.preferredVoice);
      if (match) utterance.voice = match;
    }
    window.speechSynthesis.speak(utterance);
  }, [currentQuestion, tts.isSupported, voicePrefs]);

  useEffect(() => {
    if (
      currentQuestion &&
      !currentQuestion.answer &&
      voicePrefs.enableQuestionReadAloud &&
      voicePrefs.autoReadQuestions &&
      tts.isSupported &&
      lastNarratedIdRef.current !== currentQuestion.questionId
    ) {
      lastNarratedIdRef.current = currentQuestion.questionId;
      speakCurrentQuestion();
    }
  }, [currentQuestion, voicePrefs, tts.isSupported, speakCurrentQuestion]);

  const handleEndInterview = useCallback(async () => {
    if (ending) return;
    tts.stop();
    voiceInputRef.current?.stopRecording();
    setEnding(true);
    setError('');
    try {
      await completeInterview(id);
      navigate(`/interview/${id}/report`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to complete interview.');
      setEnding(false);
    }
  }, [ending, id, navigate]);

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
    voiceInputRef.current?.stopRecording();

    const trimmed = answerText.trim();
    if (!trimmed) {
      setError('Please speak or type your answer before submitting.');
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
      setError(
        err.response?.data?.message || 'Failed to submit or evaluate your answer.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextQuestion = async () => {
    if (!currentQuestion || advancing) return;
    voiceInputRef.current?.stopRecording();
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
        const nextIdx = (res.questions || questions).findIndex(
          (q) => q.questionId === res.nextQuestion.questionId
        );
        if (nextIdx >= 0) setCurrentIndex(nextIdx);
      } else if (res.nextQuestion) {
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

  if (loading) {
    return <LoadingSpinner label="Entering interview room..." />;
  }

  if (!interview) {
    return <ErrorMessage message={error || 'Interview not found.'} />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Top Session Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {interview.jobRole} • {interview.interviewType}
            </h1>
            <p className="text-xs text-slate-500">
              {interview.experienceLevel} • Difficulty: {interview.difficulty}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <InterviewTimer
              startedAt={interview.startedAt}
              durationMinutes={interview.durationMinutes}
              onTimeout={handleTimeout}
              stopped={interview.status === 'completed'}
            />
            <button
              type="button"
              onClick={handleEndInterview}
              disabled={ending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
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

      <ErrorMessage message={error} />

      {generationSource === 'fallback' && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            <span className="font-semibold">Local Fallback Questions Active:</span>{' '}
            Gemini AI was unavailable ({fallbackReason || 'service error'}), so structured
            role-based questions from the local question bank were generated for this session.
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

          {voicePrefs.enableQuestionReadAloud && tts.isSupported && !currentQuestion.answer && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => (tts.speaking ? tts.stop() : speakCurrentQuestion())}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                {tts.speaking ? (
                  <>
                    <VolumeX className="h-4 w-4 text-red-600" />
                    Stop Reading Question
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-blue-600" />
                    Read Question Aloud
                  </>
                )}
              </button>
            </div>
          )}

          <VoiceAnswerInput
            ref={voiceInputRef}
            interviewId={id}
            value={answerText}
            onChange={setAnswerText}
            onSubmit={handleSubmitAnswer}
            disabled={submitting || advancing}
            submitting={submitting}
            submittedAnswer={currentQuestion.answer}
            defaultMode={voicePrefs.voiceEnabled ? 'voice' : 'text'}
            allowTextFallback={voicePrefs.manualTypingFallback}
            speechLanguage={voicePrefs.speechLanguage}
          />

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
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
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
