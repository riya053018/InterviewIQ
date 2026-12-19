import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, ArrowLeft, Mic, CheckCircle2 } from 'lucide-react';
import { getInterviewDetails } from '../services/api.js';
import EvaluationCard from '../components/EvaluationCard.jsx';
import SkillBadge from '../components/SkillBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function InterviewFeedback() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getInterviewDetails(id);
        if (active) setDetails(data);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load interview report.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <LoadingSpinner label="Loading interview evaluation report..." />;
  }

  if (error || !details) {
    return <ErrorMessage message={error || 'Interview report not found.'} />;
  }

  const { interview, questions, progress } = details;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <Link
          to="/interview/setup"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Mic className="h-4 w-4" />
          Start New Interview
        </Link>
      </div>

      {/* Summary Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#060d1f] via-[#0f214d] to-[#1d4ed8] p-7 text-white shadow-lg">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {interview.status === 'completed' ? 'Interview Completed' : 'Session Summary'}
            </span>
            <h1 className="mt-2 text-2xl font-bold">{interview.jobRole}</h1>
            <p className="mt-1 text-sm text-blue-100/90">
              {interview.interviewType} • {interview.experienceLevel} • {interview.difficulty}
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 px-5 py-4 text-center ring-1 ring-white/20">
            <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-blue-200">
              <Award className="h-4 w-4" />
              Average Score
            </div>
            <p className="mt-1 text-3xl font-bold">
              {progress.averageScore !== null ? `${progress.averageScore}%` : '—'}
            </p>
            <p className="text-xs text-blue-200">
              {progress.answeredCount} / {progress.totalQuestions} answered
            </p>
          </div>
        </div>
      </div>

      {/* Question-by-Question Breakdown */}
      <div className="space-y-6">
        {questions.map((q, idx) => (
          <div
            key={q.questionId}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                Q{idx + 1}
              </span>
              <SkillBadge label={q.category} variant="blue" />
              {q.isFollowUp && <SkillBadge label="Follow-Up" variant="amber" />}
            </div>

            <h2 className="text-base font-semibold text-slate-900">{q.questionText}</h2>

            {q.answer ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">Your Answer</span>
                  <span>Time taken: {q.answer.responseTimeSeconds}s</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-slate-700">
                  {q.answer.answerText}
                </p>
              </div>
            ) : (
              <p className="text-xs italic text-slate-400">Question was not answered.</p>
            )}

            {q.evaluation && <EvaluationCard evaluation={q.evaluation} />}
          </div>
        ))}
      </div>
    </div>
  );
}
