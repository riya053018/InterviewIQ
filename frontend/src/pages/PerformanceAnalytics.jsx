import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Award, Trophy, ArrowUpRight, Mic } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { getPerformanceAnalytics } from '../services/api.js';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function PerformanceAnalytics() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getPerformanceAnalytics();
        if (active) setAnalytics(data);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load performance analytics.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSpinner label="Calculating performance trends..." />;
  }

  if (error) {
    return <ErrorMessage message={error} />;
  }

  const { summary, trends } = analytics || {
    summary: {
      totalCompleted: 0,
      averageScore: null,
      highestScore: null,
      lowestScore: null,
      improvementPercentage: null,
    },
    trends: [],
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Performance Analytics</h1>
            <p className="text-sm text-slate-500">
              Track your interview scores, technical accuracy, and communication trends over time
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-500">Completed</span>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.totalCompleted}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-500">Average Score</span>
          <p className="mt-2 text-2xl font-bold text-blue-600">
            {summary.averageScore !== null ? `${summary.averageScore}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-semibold uppercase text-slate-500">
            <Trophy className="h-3.5 w-3.5 text-amber-500" /> Highest
          </span>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {summary.highestScore !== null ? `${summary.highestScore}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-semibold uppercase text-slate-500">
            <Award className="h-3.5 w-3.5 text-slate-400" /> Lowest
          </span>
          <p className="mt-2 text-2xl font-bold text-slate-700">
            {summary.lowestScore !== null ? `${summary.lowestScore}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-semibold uppercase text-slate-500">
            <ArrowUpRight className="h-3.5 w-3.5 text-blue-500" /> Improvement
          </span>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary.improvementPercentage !== null
              ? `${summary.improvementPercentage > 0 ? '+' : ''}${summary.improvementPercentage}%`
              : 'N/A'}
          </p>
          {summary.improvementPercentage === null && (
            <p className="mt-1 text-[11px] text-slate-400">
              Complete 2+ interviews to measure trend
            </p>
          )}
        </div>
      </div>

      {trends.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">
            Complete at least one evaluated mock interview to view performance charts.
          </p>
          <Link
            to="/interview/setup"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Mic className="h-4 w-4" />
            Start Mock Interview
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Overall, Technical & Communication Trends
          </h2>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="sessionNumber"
                  tickFormatter={(v) => `Session ${v}`}
                  tick={{ fontSize: 11 }}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="overallScore"
                  name="Overall Score"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="technicalAccuracy"
                  name="Technical Accuracy"
                  stroke="#10b981"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="communicationClarity"
                  name="Communication & Clarity"
                  stroke="#f59e0b"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
