const RUBRIC_ITEMS = [
  { key: 'technicalAccuracy', label: 'Technical Accuracy', weight: '35%' },
  { key: 'conceptualUnderstanding', label: 'Conceptual Understanding', weight: '25%' },
  { key: 'relevance', label: 'Relevance to Question', weight: '15%' },
  { key: 'communicationClarity', label: 'Communication & Clarity', weight: '15%' },
  { key: 'completeness', label: 'Completeness', weight: '10%' },
];

export default function ScoreBreakdown({ evaluation }) {
  if (!evaluation) return null;

  return (
    <div className="space-y-3">
      {RUBRIC_ITEMS.map(({ key, label, weight }) => {
        const val = Number(evaluation[key] ?? 0);
        return (
          <div key={key}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                {label} <span className="text-slate-400">({weight})</span>
              </span>
              <span className="font-semibold text-slate-900">{val}/100</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
