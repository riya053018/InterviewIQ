import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, RefreshCw } from 'lucide-react';
import { getResumeData, getUserPreferences, createInterview } from '../services/api.js';
import InterviewConfigurationForm from '../components/InterviewConfigurationForm.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function InterviewSetup() {
  const navigate = useNavigate();
  const inFlightRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [hasResume, setHasResume] = useState(false);
  const [hasJobMatch, setHasJobMatch] = useState(false);
  const [error, setError] = useState('');

  const [config, setConfig] = useState({
    selectedRole: 'Full Stack Developer',
    customRole: '',
    experienceLevel: 'Fresher',
    difficulty: 'Medium',
    interviewType: 'Technical Interview',
    totalQuestions: 5,
    durationMinutes: 15,
    mode: 'text',
    focusTopics: '',
    useResumeContext: true,
    useJobDescription: false,
    jobDescriptionText: '',
  });

  useEffect(() => {
    let active = true;
    async function loadContext() {
      try {
        const [resumeRes, prefsRes] = await Promise.allSettled([
          getResumeData(),
          getUserPreferences(),
        ]);
        if (!active) return;

        const resumeExists =
          resumeRes.status === 'fulfilled' && Boolean(resumeRes.value.resume);
        const jobMatchExists =
          resumeRes.status === 'fulfilled' &&
          (resumeRes.value.jobMatches?.length || 0) > 0;

        setHasResume(resumeExists);
        setHasJobMatch(jobMatchExists);

        const prefs =
          prefsRes.status === 'fulfilled' ? prefsRes.value.preferences : null;

        setConfig((prev) => ({
          ...prev,
          selectedRole: prefs?.preferredJobRole || prev.selectedRole,
          difficulty: prefs?.preferredDifficulty || prev.difficulty,
          interviewType: prefs?.preferredInterviewType || prev.interviewType,
          totalQuestions: prefs?.preferredQuestionCount || prev.totalQuestions,
          durationMinutes: prefs?.preferredDuration || prev.durationMinutes,
          useResumeContext:
            resumeExists && (prefs ? prefs.enableResumeQuestions : true),
          useJobDescription: prefs ? prefs.enableJdQuestions : prev.useJobDescription,
          mode: prefs ? (prefs.voiceEnabled ? 'voice' : 'text') : prev.mode,
        }));
      } catch {
        // Non-blocking: candidate can still configure an interview without saved preferences
      } finally {
        if (active) setLoading(false);
      }
    }
    loadContext();
    return () => {
      active = false;
    };
  }, []);

  const runGeneration = async () => {
    if (inFlightRef.current) return;
    setError('');

    const finalRole =
      config.selectedRole === 'Custom job role'
        ? config.customRole.trim()
        : config.selectedRole;

    if (!finalRole || finalRole.length < 2) {
      setError('Please select or enter a valid job role.');
      return;
    }

    const duration = Number(config.durationMinutes);
    if (!Number.isInteger(duration) || duration < 5 || duration > 180) {
      setError('Interview duration must be between 5 and 180 minutes.');
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setLoadingStage('Validating configuration and preparing interview questions...');

    const stageTimer = setTimeout(() => {
      setLoadingStage('Generating structured questions and saving your interview session...');
    }, 4000);

    try {
      const data = await createInterview({
        jobRole: finalRole,
        experienceLevel: config.experienceLevel,
        difficulty: config.difficulty,
        interviewType: config.interviewType,
        totalQuestions: Number(config.totalQuestions),
        durationMinutes: duration,
        focusTopics: config.focusTopics.trim(),
        useResumeContext: config.useResumeContext,
        useJobDescription: config.useJobDescription,
        jobDescriptionText: config.jobDescriptionText.trim(),
      });

      const targetRoute =
        config.mode === 'voice'
          ? `/interview/${data.interview.interviewId}/voice`
          : `/interview/${data.interview.interviewId}`;

      navigate(targetRoute, {
        state: {
          generationSource: data.generationSource || 'gemini',
          fallbackReason: data.fallbackReason || null,
        },
      });
    } catch (err) {
      if (err.code === 'ECONNABORTED') {
        setError('Request timed out while generating questions. Please try again.');
      } else if (!err.response) {
        setError('Unable to reach the InterviewIQ backend server. Please verify it is running.');
      } else {
        setError(
          err.response?.data?.message || 'Failed to generate interview questions.'
        );
      }
    } finally {
      clearTimeout(stageTimer);
      inFlightRef.current = false;
      setSubmitting(false);
      setLoadingStage('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runGeneration();
  };

  if (loading) {
    return <LoadingSpinner label="Preparing interview setup..." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Configure Mock Interview</h1>
            <p className="mt-1 text-sm text-slate-500">
              Customize your target role, difficulty, interview style, and resume context.
              Gemini AI will generate tailored questions for your session.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
          <ErrorMessage message={error} className="border-0 bg-transparent p-0" />
          <button
            type="button"
            onClick={runGeneration}
            disabled={submitting}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {submitting ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <LoadingSpinner
            label={
              loadingStage || 'Generating your personalized interview questions...'
            }
          />
        </div>
      ) : (
        <InterviewConfigurationForm
          config={config}
          onChange={setConfig}
          onSubmit={handleSubmit}
          submitting={submitting}
          hasResume={hasResume}
          hasJobMatch={hasJobMatch}
        />
      )}
    </div>
  );
}
