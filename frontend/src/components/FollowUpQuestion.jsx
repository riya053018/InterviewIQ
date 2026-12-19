import { GitBranch } from 'lucide-react';

export default function FollowUpQuestion({ reason, followUpType }) {
  if (!reason) return null;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
      <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
      <div>
        <span className="font-semibold uppercase tracking-wide">
          Adaptive Follow-Up ({followUpType?.replace(/_/g, ' ') || 'follow up'}):
        </span>{' '}
        <span>{reason}</span>
      </div>
    </div>
  );
}
