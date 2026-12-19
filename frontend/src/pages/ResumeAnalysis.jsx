import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Code2,
  GraduationCap,
  Briefcase,
  FolderGit2,
  Award,
  TrendingUp,
  AlertTriangle,
  Compass,
  Lightbulb,
  FileUp,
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
import { getResumeData, analyzeResume } from '../services/api.js';
import AnalysisCard from '../components/AnalysisCard.jsx';
import SkillBadge from '../components/SkillBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function ResumeAnalysis() {
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [resume, setResume] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getResumeData();
        if (!active) return;
        setResume(data.resume || null);
        setAnalysis(data.latestAnalysis || null);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load resume analysis.');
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

  const handleAnalyze = async () => {
    setError('');
    setAnalyzing(true);
    try {
      const data = await analyzeResume();
      setAnalysis(data.analysis);
    } catch (err) {
      setError(err.response?.data?.message || 'AI resume analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading resume analysis dashboard..." />;
  }

  if (!resume) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <FileUp className="mx-auto h-10 w-10 text-blue-600" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">No Resume Uploaded Yet</h1>
        <p className="mt-2 text-sm text-slate-600">
          Upload your PDF resume first so Gemini AI can analyze your skills, experience, and
          career fit.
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

  const skillChartData = analysis
    ? [
        { category: 'Technical', count: analysis.technicalSkills?.length || 0 },
        { category: 'Languages', count: analysis.programmingLanguages?.length || 0 },
        { category: 'Frameworks', count: analysis.frameworksAndTools?.length || 0 },
        { category: 'Strengths', count: analysis.strengths?.length || 0 },
        { category: 'Gaps', count: analysis.missingOrWeakSkills?.length || 0 },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">AI Resume Analysis Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Active Resume: <span className="font-medium text-slate-700">{resume.originalFilename}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50 sm:self-auto"
        >
          <Sparkles className="h-4 w-4" />
          {analyzing
            ? 'Analyzing with Gemini...'
            : analysis
              ? 'Re-run AI Analysis'
              : 'Generate AI Analysis'}
        </button>
      </div>

      <ErrorMessage message={error} />

      {analyzing && <LoadingSpinner label="Gemini AI is analyzing your resume..." />}

      {!analysis && !analyzing && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-blue-600" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            Ready to Analyze Your Resume
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Click &ldquo;Generate AI Analysis&rdquo; above to extract structured insights from your
            uploaded resume.
          </p>
        </div>
      )}

      {analysis && !analyzing && (
        <div className="space-y-6">
          {/* Overview + Skill Distribution Chart */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <AnalysisCard
                title="Professional Summary"
                subtitle="Extracted & synthesized from your resume"
                icon={Sparkles}
              >
                <p className="text-sm leading-relaxed text-slate-700">
                  {analysis.professionalSummary || 'No summary extracted.'}
                </p>

                {analysis.suggestedJobRoles?.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Compass className="h-3.5 w-3.5 text-blue-600" />
                      AI-Suggested Job Roles
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {analysis.suggestedJobRoles.map((role) => (
                        <SkillBadge key={role} label={role} variant="indigo" />
                      ))}
                    </div>
                  </div>
                )}
              </AnalysisCard>
            </div>

            <AnalysisCard
              title="Skill & Gap Snapshot"
              subtitle="Count by category"
              icon={Code2}
            >
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </AnalysisCard>
          </div>

          {/* Extracted Skills */}
          <AnalysisCard
            title="Extracted Skills & Technologies"
            subtitle="Factual skills identified in your resume"
            icon={Code2}
          >
            <div className="grid gap-5 md:grid-cols-3">
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Programming Languages
                </h4>
                <div className="flex flex-wrap gap-2">
                  {analysis.programmingLanguages?.length > 0 ? (
                    analysis.programmingLanguages.map((item) => (
                      <SkillBadge key={item} label={item} variant="blue" />
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">None listed</span>
                  )}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Frameworks & Tools
                </h4>
                <div className="flex flex-wrap gap-2">
                  {analysis.frameworksAndTools?.length > 0 ? (
                    analysis.frameworksAndTools.map((item) => (
                      <SkillBadge key={item} label={item} variant="indigo" />
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">None listed</span>
                  )}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Technical Skills
                </h4>
                <div className="flex flex-wrap gap-2">
                  {analysis.technicalSkills?.length > 0 ? (
                    analysis.technicalSkills.map((item) => (
                      <SkillBadge key={item} label={item} variant="slate" />
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">None listed</span>
                  )}
                </div>
              </div>
            </div>
          </AnalysisCard>

          {/* Education & Experience */}
          <div className="grid gap-6 lg:grid-cols-2">
            <AnalysisCard title="Education Details" icon={GraduationCap}>
              {analysis.educationDetails?.length > 0 ? (
                <div className="space-y-3">
                  {analysis.educationDetails.map((edu, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                      <p className="text-sm font-semibold text-slate-900">{edu.degree}</p>
                      <p className="text-xs text-slate-600">
                        {edu.institution} {edu.year ? `• ${edu.year}` : ''}
                      </p>
                      {edu.details && (
                        <p className="mt-1 text-xs text-slate-500">{edu.details}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No education details found in resume.</p>
              )}
            </AnalysisCard>

            <AnalysisCard title="Work Experience" icon={Briefcase}>
              {analysis.workExperience?.length > 0 ? (
                <div className="space-y-3">
                  {analysis.workExperience.map((exp, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                      <p className="text-sm font-semibold text-slate-900">
                        {exp.role} {exp.company ? `at ${exp.company}` : ''}
                      </p>
                      {exp.duration && (
                        <p className="text-xs text-slate-500">{exp.duration}</p>
                      )}
                      {exp.highlights?.length > 0 && (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                          {exp.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No work experience entries found.</p>
              )}
            </AnalysisCard>
          </div>

          {/* Projects & Certifications */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <AnalysisCard title="Projects" icon={FolderGit2}>
                {analysis.projects?.length > 0 ? (
                  <div className="space-y-3">
                    {analysis.projects.map((proj, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                        <p className="text-sm font-semibold text-slate-900">{proj.name}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {proj.description}
                        </p>
                        {proj.technologies?.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {proj.technologies.map((tech) => (
                              <SkillBadge key={tech} label={tech} variant="blue" />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No projects found in resume.</p>
                )}
              </AnalysisCard>
            </div>

            <AnalysisCard title="Certifications" icon={Award}>
              {analysis.certifications?.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700">
                  {analysis.certifications.map((cert, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium"
                    >
                      {cert}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No certifications listed.</p>
              )}
            </AnalysisCard>
          </div>

          {/* Strengths, Weaknesses, Recommendations */}
          <div className="grid gap-6 lg:grid-cols-3">
            <AnalysisCard
              title="Strengths"
              subtitle="AI-identified highlights"
              icon={TrendingUp}
            >
              <ul className="space-y-2 text-sm text-slate-700">
                {analysis.strengths?.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </AnalysisCard>

            <AnalysisCard
              title="Missing Skills & Weaknesses"
              subtitle="AI-identified gaps"
              icon={AlertTriangle}
            >
              <div className="space-y-3">
                {analysis.missingOrWeakSkills?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.missingOrWeakSkills.map((skill) => (
                      <SkillBadge key={skill} label={skill} variant="amber" />
                    ))}
                  </div>
                )}
                {analysis.areasForImprovement?.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {analysis.areasForImprovement.map((area, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                        <span>{area}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </AnalysisCard>

            <AnalysisCard
              title="Resume Recommendations"
              subtitle="Actionable improvements"
              icon={Lightbulb}
            >
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {analysis.resumeImprovementRecommendations?.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </AnalysisCard>
          </div>
        </div>
      )}
    </div>
  );
}
