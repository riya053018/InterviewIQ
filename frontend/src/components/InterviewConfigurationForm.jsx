import { Sparkles, FileText, Briefcase } from 'lucide-react';

const JOB_ROLES = [
  'Software Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'AI Engineer',
  'Java Developer',
  'Python Developer',
  'DevOps Engineer',
  'QA Engineer',
  'Custom job role',
];

const EXPERIENCE_LEVELS = [
  'Fresher',
  '0–1 years',
  '1–3 years',
  '3–5 years',
  '5+ years',
];

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const INTERVIEW_TYPES = [
  'Technical Interview',
  'HR Interview',
  'Coding Interview',
  'Project-Based Interview',
  'Mixed Interview',
];

const QUESTION_COUNTS = [5, 10, 15, 20];

export default function InterviewConfigurationForm({
  config,
  onChange,
  onSubmit,
  submitting,
  hasResume,
  hasJobMatch,
}) {
  const handleField = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    onChange((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {/* Job Role */}
        <div>
          <label className="block text-sm font-medium text-slate-700">Job Role *</label>
          <select
            value={config.selectedRole}
            onChange={handleField('selectedRole')}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          >
            {JOB_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>

        {/* Custom Role Input */}
        {config.selectedRole === 'Custom job role' && (
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Custom Job Title *
            </label>
            <input
              type="text"
              required
              value={config.customRole}
              onChange={handleField('customRole')}
              placeholder="e.g., Cloud Security Architect"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        )}

        {/* Experience Level */}
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Experience Level *
          </label>
          <select
            value={config.experienceLevel}
            onChange={handleField('experienceLevel')}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          >
            {EXPERIENCE_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        {/* Difficulty */}
        <div>
          <label className="block text-sm font-medium text-slate-700">Difficulty *</label>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {DIFFICULTIES.map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, difficulty: diff }))}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  config.difficulty === diff
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>

        {/* Interview Type */}
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Interview Type *
          </label>
          <select
            value={config.interviewType}
            onChange={handleField('interviewType')}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          >
            {INTERVIEW_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        {/* Number of Questions */}
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Number of Questions *
          </label>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {QUESTION_COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    totalQuestions: count,
                    durationMinutes: count * 3,
                  }))
                }
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  Number(config.totalQuestions) === count
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        {/* Duration */}
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Interview Duration (minutes) *
          </label>
          <input
            type="number"
            min="5"
            max="180"
            required
            value={config.durationMinutes}
            onChange={handleField('durationMinutes')}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        {/* Interview Mode: Text vs Voice */}
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Interview Mode *
          </label>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {[
              { value: 'text', label: 'Text Interview' },
              { value: 'voice', label: 'Voice Interview (Mic)' },
            ].map((mode) => (
              <button
                key={mode.value}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, mode: mode.value }))}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  (config.mode || 'text') === mode.value
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Specific Skills or Topics */}
      <div>
        <label className="block text-sm font-medium text-slate-700">
          Specific Skills or Topics (optional)
        </label>
        <input
          type="text"
          value={config.focusTopics}
          onChange={handleField('focusTopics')}
          placeholder="e.g., React hooks, REST APIs, SQL indexing, system design"
          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      {/* Context Toggles */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={config.useResumeContext}
            onChange={handleField('useResumeContext')}
            disabled={!hasResume}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <div className="text-sm">
            <span className="flex items-center gap-1.5 font-medium text-slate-900">
              <FileText className="h-4 w-4 text-blue-600" />
              Use Uploaded Resume Context
            </span>
            <p className="text-xs text-slate-500">
              {hasResume
                ? 'Tailor questions to your actual projects, skills, and experience.'
                : 'No resume uploaded yet. Questions will be generated from your role and experience level.'}
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={config.useJobDescription}
            onChange={handleField('useJobDescription')}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <div className="text-sm">
            <span className="flex items-center gap-1.5 font-medium text-slate-900">
              <Briefcase className="h-4 w-4 text-indigo-600" />
              Include Target Job Description
            </span>
            <p className="text-xs text-slate-500">
              {hasJobMatch
                ? 'Paste a job description below or leave blank to use your latest Job Matcher description.'
                : 'Paste a target job description below to align interview questions.'}
            </p>
          </div>
        </label>

        {config.useJobDescription && (
          <textarea
            rows={4}
            value={config.jobDescriptionText}
            onChange={handleField('jobDescriptionText')}
            placeholder="Paste target job description here (optional if already matched in Job Matcher)..."
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {submitting ? 'Generating Interview Questions...' : 'Start AI Interview'}
        </button>
      </div>
    </form>
  );
}
