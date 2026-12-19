import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCheck,
  FileText,
  BarChart3,
  Target,
  ArrowRight,
  Server,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Mic,
  Award,
  Clock,
  Play,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  checkBackendHealth,
  getProfile,
  getResumeData,
  getInterviewsSummary,
} from '../services/api.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import SkillBadge from '../components/SkillBadge.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profileCompletion, setProfileCompletion] = useState(0);
  const [resumeState, setResumeState] = useState({
    resume: null,
    latestAnalysis: null,
    jobMatches: [],
  });
  const [interviewState, setInterviewState] = useState({
    interviews: [],
    stats: {
      totalInterviews: 0,
      completedInterviews: 0,
      ongoingInterviews: 0,
      averageScore: null,
    },
  });
  const [health, setHealth] = useState({ status: 'checking', message: '' });

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const [profileRes, resumeRes, interviewRes, healthRes] =
          await Promise.allSettled([
            getProfile(),
            getResumeData(),
            getInterviewsSummary(),
            checkBackendHealth(),
          ]);

        if (!active) return;

        if (profileRes.status === 'fulfilled') {
          setProfileCompletion(profileRes.value.completionPercentage ?? 0);
        }
        if (resumeRes.status === 'fulfilled') {
          setResumeState({
            resume: resumeRes.value.resume || null,
            latestAnalysis: resumeRes.value.latestAnalysis || null,
            jobMatches: resumeRes.value.jobMatches || [],
          });
        }
        if (interviewRes.status === 'fulfilled') {
          setInterviewState({
            interviews: interviewRes.value.interviews || [],
            stats: interviewRes.value.stats || {
              totalInterviews: 0,
              completedInterviews: 0,
              ongoingInterviews: 0,
              averageScore: null,
            },
          });
        }
        if (healthRes.status === 'fulfilled') {
          setHealth({
            status: healthRes.value.success ? 'connected' : 'error',
            message: healthRes.value.message,
          });
        } else {
          setHealth({
            status: 'error',
            message:
              healthRes.reason?.response?.data?.message ||
              'Backend or MySQL connection unavailable.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSpinner label="Loading your InterviewIQ workspace..." />;
  }

  const latestMatch = resumeState.jobMatches?.[0] || null;
  const totalSkills =
    (resumeState.latestAnalysis?.technicalSkills?.length || 0) +
    (resumeState.latestAnalysis?.programmingLanguages?.length || 0) +
    (resumeState.latestAnalysis?.frameworksAndTools?.length || 0);

  return (
    <div className="space-y-6">
      {/* Welcome & Start Interview Banner */}
      <section className="flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-br from-[#060d1f] via-[#0f214d] to-[#1d4ed8] p-7 text-white shadow-lg sm:flex-row sm:items-center sm:p-9">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200 ring-1 ring-white/20">
            <Sparkles className="h-3.5 w-3.5" />
            Candidate Workspace
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {user?.fullName || 'Candidate'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-blue-100/90 sm:text-base">
            Practise AI-powered mock interviews tailored to your resume, get rubric-based
            evaluations, and track your readiness.
          </p>
        </div>

        <Link
          to="/interview/setup"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-md transition-transform hover:scale-[1.02]"
        >
          <Mic className="h-4 w-4 text-blue-600" />
          Start New Interview
        </Link>
      </section>

      {/* Summary Cards Grid */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Profile Completion */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Profile Completion
              </span>
              <UserCheck className="h-5 w-5 text-blue-600" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{profileCompletion}%</p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${profileCompletion}%` }}
              />
            </div>
          </div>
          <Link
            to="/profile"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Update Profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Resume Upload Status */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Resume Status
              </span>
              <FileText className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-3 truncate text-base font-bold text-slate-900">
              {resumeState.resume ? resumeState.resume.originalFilename : 'No Resume Uploaded'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {resumeState.resume
                ? `${totalSkills} skills analyzed`
                : 'Upload a text-based PDF resume (max 5 MB)'}
            </p>
          </div>
          <Link
            to="/resume"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            {resumeState.resume ? 'Manage Resume' : 'Upload Resume'}{' '}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Completed & Ongoing Interviews */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Mock Interviews
              </span>
              <BarChart3 className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {interviewState.stats.completedInterviews}
              <span className="ml-1.5 text-sm font-medium text-slate-500">completed</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {interviewState.stats.ongoingInterviews} ongoing session(s)
            </p>
          </div>
          <Link
            to="/interview/setup"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Configure Interview <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Average Interview Score & Latest Job Match */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Average Interview Score
              </span>
              <Award className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {interviewState.stats.averageScore !== null
                ? `${interviewState.stats.averageScore}%`
                : '—'}
            </p>
            <p className="mt-1 truncate text-xs text-slate-500">
              {latestMatch
                ? `Latest job match: ${latestMatch.matchPercentage}% (${latestMatch.jobTitle})`
                : 'Complete an interview to see your score'}
            </p>
          </div>
          <Link
            to="/job-matcher"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Job Matcher <Target className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Recent Interviews */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Interviews</h2>
            <p className="text-xs text-slate-500">
              Resume ongoing sessions or review completed feedback reports
            </p>
          </div>
          <Link
            to="/interview/setup"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            + New Interview
          </Link>
        </div>

        {interviewState.interviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
            <p className="text-sm text-slate-600">
              You haven&apos;t started any mock interviews yet.
            </p>
            <Link
              to="/interview/setup"
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Mic className="h-3.5 w-3.5" />
              Start Your First Interview
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {interviewState.interviews.slice(0, 6).map((item) => (
              <div
                key={item.interviewId}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.jobRole}
                    </span>
                    <SkillBadge
                      label={item.status === 'completed' ? 'Completed' : 'Ongoing'}
                      variant={item.status === 'completed' ? 'emerald' : 'amber'}
                    />
                    <SkillBadge label={item.difficulty} variant="blue" />
                  </div>
                  <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    {item.interviewType} • {item.answeredCount}/{item.totalQuestions} answered
                    {item.averageScore !== null ? ` • Score: ${item.averageScore}%` : ''}
                  </p>
                </div>

                {item.status === 'completed' ? (
                  <Link
                    to={`/interview/${item.interviewId}/report`}
                    className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:self-auto"
                  >
                    View Report <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Link
                    to={`/interview/${item.interviewId}`}
                    className="inline-flex items-center gap-1.5 self-start rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 sm:self-auto"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Resume Interview
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* System Health Status */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Server className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              System & MySQL Database Health
            </h2>
            <div className="mt-0.5 flex items-center gap-2 text-xs">
              {health.status === 'connected' ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="font-medium text-emerald-700">{health.message}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  <span className="font-medium text-amber-700">{health.message}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
