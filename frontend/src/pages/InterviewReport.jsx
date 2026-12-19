import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  RefreshCw,
  Award,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  getInterviewReport,
  regenerateInterviewReport,
  downloadInterviewReportPdf,
} from '../services/api.js';
import EvaluationCard from '../components/EvaluationCard.jsx';
import SkillBadge from '../components/SkillBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function InterviewReport() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await getInterviewReport(id);
        if (active) setData(res);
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

  const handleRegenerate = async () => {
    setRegenerating(true);
    setError('');
    try {
      const res = await regenerateInterviewReport(id);
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to regenerate AI summary.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setError('');
    try {
      const blob = await downloadInterviewReportPdf(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `InterviewIQ_Report_${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to download PDF report.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Generating your performance report..." />;
  }

  if (!data) {
    return <ErrorMessage message={error || 'Report not found.'} />;
  }

  const {
    interview,
    progress,
    rubric,
    categoryBreakdown,
    questionBreakdown,
    questions,
    report,
  } = data;

  const rubricChartData = [
    { name: 'Technical', score: rubric.technicalAccuracy },
    { name: 'Conceptual', score: rubric.conceptualUnderstanding },
    { name: 'Relevance', score: rubric.relevance },
    { name: 'Clarity', score: rubric.communicationClarity },
    { name: 'Complete', score: rubric.completeness },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/history"
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Interview History
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
            {regenerating ? 'Regenerating...' : 'Regenerate Summary'}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {downloadingPdf ? 'Preparing PDF...' : 'Download PDF Report'}
          </button>
        </div>
      </div>

      <ErrorMessage message={error} />

      {/* Overall Performance Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-[#060d1f] via-[#0f214d] to-[#1d4ed8] p-7 text-white shadow-lg">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
              <Award className="h-3.5 w-3.5" />
              Performance Report
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{interview.jobRole}</h1>
            <p className="mt-1 text-sm text-blue-100/90">
              {interview.interviewType} • {interview.difficulty} •{' '}
              {new Date(interview.createdAt).toLocaleDateString()} • Duration:{' '}
              {interview.durationMinutes} min
            </p>
            <p className="mt-1 text-xs text-blue-200">
              Attempted: {progress.answeredCount}/{progress.totalQuestions} • Evaluated:{' '}
              {rubric.evaluatedCount}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-white/10 px-6 py-4 text-center ring-1 ring-white/20">
              <p className="text-xs font-medium text-blue-200">Overall Score</p>
              <p className="mt-1 text-3xl font-bold">{rubric.overallScore}/100</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-6 py-4 text-center ring-1 ring-white/20">
              <p className="text-xs font-medium text-blue-200">Grade</p>
              <p className="mt-1 text-3xl font-bold text-emerald-300">
                {report.performanceGrade}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* AI Executive Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900">AI Performance Summary</h2>
        </div>

        <p className="text-sm leading-relaxed text-slate-700">{report.overallAssessment}</p>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Technical Readiness
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              {report.technicalReadiness}
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Communication Assessment
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              {report.communicationAssessment}
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              Strongest Areas
            </h3>
            <ul className="space-y-1 text-xs text-slate-700">
              {report.strongestAreas?.map((s, i) => (
                <li key={i}>• {s}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              Weakest Areas
            </h3>
            <ul className="space-y-1 text-xs text-slate-700">
              {report.weakestAreas?.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Recharts Visualizations */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <BarChart3 className="h-4 w-4 text-blue-600" />
            Rubric Breakdown
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rubricChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="score" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Category-Wise Scores</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="averageScore" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Question-Wise Scores</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={questionBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="questionNumber" tickFormatter={(v) => `Q${v}`} tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="score" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Question-Wise Analysis */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Question-Wise Analysis</h2>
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

            <h3 className="text-base font-semibold text-slate-900">{q.questionText}</h3>

            {q.answer ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-1 text-xs font-semibold text-slate-700">Your Answer</p>
                <p className="whitespace-pre-wrap text-sm text-slate-700">
                  {q.answer.answerText}
                </p>
              </div>
            ) : (
              <p className="text-xs italic text-slate-400">Not answered.</p>
            )}

            {q.evaluation && <EvaluationCard evaluation={q.evaluation} />}
          </div>
        ))}
      </section>
    </div>
  );
}
