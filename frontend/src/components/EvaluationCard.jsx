import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lightbulb,
  BookOpen,
  Award,
} from 'lucide-react';
import ScoreBreakdown from './ScoreBreakdown.jsx';
import SkillBadge from './SkillBadge.jsx';

export default function EvaluationCard({ evaluation }) {
  if (!evaluation) return null;

  const score = Number(evaluation.overallScore ?? 0);
  const badgeColor =
    score >= 75
      ? 'bg-emerald-100 text-emerald-800'
      : score >= 50
        ? 'bg-blue-100 text-blue-800'
        : 'bg-amber-100 text-amber-800';

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Award className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-bold text-slate-900">AI Answer Evaluation</h3>
        </div>
        <span className={`rounded-full px-3.5 py-1 text-sm font-bold ${badgeColor}`}>
          Overall Score: {score} / 100
        </span>
      </div>

      <ScoreBreakdown evaluation={evaluation} />

      <div className="grid gap-4 pt-2 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            What You Did Well
          </h4>
          <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
            {evaluation.strengths?.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            What Was Missing
          </h4>
          <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
            {evaluation.weaknesses?.length > 0 ? (
              evaluation.weaknesses.map((item, i) => <li key={i}>• {item}</li>)
            ) : (
              <li>No major omissions noted.</li>
            )}
          </ul>
        </div>
      </div>

      {evaluation.incorrectConcepts?.length > 0 && (
        <div className="rounded-xl border border-red-100 bg-red-50/50 p-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-800">
            <XCircle className="h-4 w-4" />
            Incorrect Concepts
          </h4>
          <ul className="space-y-1.5 text-xs leading-relaxed text-red-900">
            {evaluation.incorrectConcepts.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.improvementSuggestions?.length > 0 && (
        <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-blue-800">
            <Lightbulb className="h-4 w-4" />
            Improvement Suggestions
          </h4>
          <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
            {evaluation.improvementSuggestions.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.sampleAnswer && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Sample Improved Answer
          </h4>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
            {evaluation.sampleAnswer}
          </p>
        </div>
      )}

      {evaluation.studyTopics?.length > 0 && (
        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <BookOpen className="h-3.5 w-3.5 text-blue-600" />
            Key Concepts to Study
          </h4>
          <div className="flex flex-wrap gap-2">
            {evaluation.studyTopics.map((topic) => (
              <SkillBadge key={topic} label={topic} variant="indigo" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
