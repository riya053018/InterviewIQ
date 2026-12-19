import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  Search,
  Download,
  FileText,
  Play,
  Calendar,
} from 'lucide-react';
import {
  getInterviewHistory,
  downloadInterviewReportPdf,
} from '../services/api.js';
import SkillBadge from '../components/SkillBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function InterviewHistory() {
  const [loading, setLoading] = useState(true);
  const [interviews, setInterviews] = useState([]);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [interviewType, setInterviewType] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getInterviewHistory({
        search,
        difficulty,
        interviewType,
        sortBy,
      });
      setInterviews(data.interviews || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load interview history.');
    } finally {
      setLoading(false);
    }
  }, [search, difficulty, interviewType, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const handleDownloadPdf = async (interviewId) => {
    setDownloadingId(interviewId);
    setError('');
    try {
      const blob = await downloadInterviewReportPdf(interviewId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `InterviewIQ_Report_${interviewId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to download PDF report.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Interview History</h1>
              <p className="text-sm text-slate-500">
                Search past sessions, view performance reports, and download PDFs
              </p>
            </div>
          </div>

          <Link
            to="/interview/setup"
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            + Start New Interview
          </Link>
        </div>

        {/* Filters & Search */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by job role..."
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          <select
            value={interviewType}
            onChange={(e) => setInterviewType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="">All Interview Types</option>
            <option value="Technical Interview">Technical Interview</option>
            <option value="HR Interview">HR Interview</option>
            <option value="Coding Interview">Coding Interview</option>
            <option value="Project-Based Interview">Project-Based Interview</option>
            <option value="Mixed Interview">Mixed Interview</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="score_desc">Highest Score</option>
            <option value="score_asc">Lowest Score</option>
          </select>
        </div>
      </div>

      <ErrorMessage message={error} />

      {loading ? (
        <LoadingSpinner label="Loading interview history..." />
      ) : interviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">No interviews match your criteria.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {interviews.map((item) => (
            <div
              key={item.interviewId}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">{item.jobRole}</h2>
                  <SkillBadge
                    label={item.status === 'completed' ? 'Completed' : 'Ongoing'}
                    variant={item.status === 'completed' ? 'emerald' : 'amber'}
                  />
                </div>

                <div className="mt-2 flex flex-wrap gap-2">
                  <SkillBadge label={item.difficulty} variant="blue" />
                  <SkillBadge label={item.interviewType} variant="indigo" />
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(item.createdAt).toLocaleDateString()} • {item.totalQuestions}{' '}
                    questions ({item.answeredCount} answered)
                  </p>
                  <p className="font-semibold text-slate-700">
                    Overall Score:{' '}
                    {item.averageScore !== null ? `${item.averageScore}/100` : 'Not evaluated'}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                {item.status === 'completed' ? (
                  <>
                    <Link
                      to={`/interview/${item.interviewId}/report`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Report
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(item.interviewId)}
                      disabled={downloadingId === item.interviewId}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingId === item.interviewId ? 'Downloading...' : 'Download PDF'}
                    </button>
                  </>
                ) : (
                  <Link
                    to={`/interview/${item.interviewId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Resume Session
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
