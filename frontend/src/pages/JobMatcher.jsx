import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Target,
  CheckCircle2,
  XCircle,
  BookOpen,
  Lightbulb,
  Briefcase,
  FileUp,
  Sparkles,
} from 'lucide-react';
import { getResumeData, matchJobDescription } from '../services/api.js';
import MatchScore from '../components/MatchScore.jsx';
import AnalysisCard from '../components/AnalysisCard.jsx';
import SkillBadge from '../components/SkillBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function JobMatcher() {
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [resume, setResume] = useState(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [activeMatch, setActiveMatch] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getResumeData();
        if (!active) return;
        setResume(data.resume || null);
        const matches = data.jobMatches || [];
        setHistory(matches);
        if (matches.length > 0) {
          setActiveMatch(matches[0]);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load job matcher.');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (jobTitle.trim().length < 2) {
      setError('Please enter a target job title.');
      return;
    }
    if (jobDescription.trim().length < 30) {
      setError('Please paste a job description (at least 30 characters).');
      return;
    }

    setMatching(true);
    try {
      const data = await matchJobDescription({
        jobTitle: jobTitle.trim(),
        jobDescription: jobDescription.trim(),
      });
      setActiveMatch(data.match);
      setHistory((prev) => [data.match, ...prev]);
    } catch (err) {
      setError(err.response?.data?.message || 'Job match analysis failed.');
    } finally {
      setMatching(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading Job Matcher..." />;
  }

  if (!resume) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <FileUp className="mx-auto h-10 w-10 text-blue-600" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">Upload a Resume First</h1>
        <p className="mt-2 text-sm text-slate-600">
          Job Matcher compares your uploaded PDF resume against a target job description.
        </p>
        <Link
          to="/resume"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Go to Upload Resume
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Job Description Matcher</h1>
            <p className="mt-1 text-sm text-slate-500">
              Compare <span className="font-medium text-slate-700">{resume.originalFilename}</span>{' '}
              against a target job posting using Gemini AI.
            </p>
          </div>
        </div>
      </div>

      <ErrorMessage message={error} />

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Target Job Title *
          </label>
          <input
            type="text"
            required
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="e.g., Full-Stack Software Engineer"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Job Description *
          </label>
          <textarea
            rows={6}
            required
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the full job description, required skills, and responsibilities here..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={matching}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {matching ? 'Comparing with Gemini...' : 'Analyze Job Match'}
          </button>
        </div>
      </form>

      {matching && <LoadingSpinner label="Gemini AI is comparing your resume to the job..." />}

      {activeMatch && !matching && (
        <div className="space-y-6">
          <MatchScore
            percentage={activeMatch.matchPercentage}
            jobTitle={activeMatch.jobTitle}
            assessmentNote={activeMatch.assessmentNote}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <AnalysisCard title="Matching Skills" icon={CheckCircle2}>
              {activeMatch.matchingSkills?.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {activeMatch.matchingSkills.map((skill) => (
                    <SkillBadge key={skill} label={skill} variant="emerald" />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No direct skill matches identified.</p>
              )}
            </AnalysisCard>

            <AnalysisCard title="Missing Skills" icon={XCircle}>
              {activeMatch.missingSkills?.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {activeMatch.missingSkills.map((skill) => (
                    <SkillBadge key={skill} label={skill} variant="red" />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No major missing skills flagged.</p>
              )}
            </AnalysisCard>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <AnalysisCard title="Relevant Projects & Experience" icon={Briefcase}>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {activeMatch.relevantProjectsAndExperience?.length > 0 ? (
                  activeMatch.relevantProjectsAndExperience.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                      <span>{item}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">None highlighted.</li>
                )}
              </ul>
            </AnalysisCard>

            <AnalysisCard title="Suggested Topics to Study" icon={BookOpen}>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {activeMatch.suggestedTopicsToStudy?.length > 0 ? (
                  activeMatch.suggestedTopicsToStudy.map((topic, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                      <span>{topic}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No study topics listed.</li>
                )}
              </ul>
            </AnalysisCard>
          </div>

          <AnalysisCard title="Recommendations & Resume Improvements" icon={Lightbulb}>
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  To Improve Job Match
                </h4>
                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                  {activeMatch.recommendationsToImproveMatch?.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Resume Tailoring Suggestions
                </h4>
                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                  {activeMatch.resumeImprovementSuggestions?.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </AnalysisCard>
        </div>
      )}

      {history.length > 1 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">Recent Match Reports</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {history.map((item) => (
              <button
                key={item.matchId}
                type="button"
                onClick={() => setActiveMatch(item)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  activeMatch?.matchId === item.matchId
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.jobTitle} ({item.matchPercentage}%)
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
