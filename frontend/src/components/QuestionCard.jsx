import { HelpCircle, Clock, Tag } from 'lucide-react';
import SkillBadge from './SkillBadge.jsx';

export default function QuestionCard({ question, index, total }) {
  if (!question) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
            <HelpCircle className="h-3.5 w-3.5 text-blue-400" />
            Question {index + 1} of {total}
          </span>
          <SkillBadge label={question.category} variant="blue" />
          <SkillBadge label={question.difficulty} variant="indigo" />
          {question.isFollowUp && (
            <SkillBadge label="Adaptive Follow-Up" variant="amber" />
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          Suggested: {Math.round((question.suggestedTimeSeconds || 180) / 60)} min
        </span>
      </div>

      <h2 className="text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl">
        {question.questionText}
      </h2>

      {question.topic && (
        <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
          <Tag className="h-3.5 w-3.5 text-slate-400" />
          <span>Topic: {question.topic}</span>
        </div>
      )}
    </div>
  );
}
