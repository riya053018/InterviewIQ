import { Info } from 'lucide-react';
import {
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
} from 'recharts';

export default function MatchScore({ percentage = 0, jobTitle, assessmentNote }) {
  const score = Math.min(100, Math.max(0, Number(percentage) || 0));

  const getScoreColor = (val) => {
    if (val >= 75) return '#10b981'; // emerald
    if (val >= 50) return '#2563eb'; // blue
    return '#f59e0b'; // amber
  };

  const chartData = [{ name: 'Match', value: score, fill: getScoreColor(score) }];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col items-center gap-6 md:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart
              cx="50%"
              cy="50%"
              innerRadius="72%"
              outerRadius="100%"
              barSize={14}
              data={chartData}
              startAngle={90}
              endAngle={-270}
            >
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar background={{ fill: '#e2e8f0' }} dataKey="value" cornerRadius={8} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-3xl font-bold text-slate-900">{score}%</span>
            <span className="text-xs font-medium text-slate-500">AI Match</span>
          </div>
        </div>

        <div className="flex-1 space-y-3 text-center md:text-left">
          <div>
            <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              Target Role Alignment
            </span>
            <h3 className="mt-2 text-xl font-bold text-slate-900">{jobTitle}</h3>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-left text-xs leading-relaxed text-slate-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <span>
              {assessmentNote ||
                'Indicative AI Estimate: This percentage reflects estimated skill and experience alignment with the pasted job description, not a guaranteed hiring probability.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
