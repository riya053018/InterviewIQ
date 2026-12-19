import { useEffect, useState } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

export default function InterviewTimer({ startedAt, durationMinutes, onTimeout, stopped }) {
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    const endMs = new Date(startedAt).getTime() + durationMinutes * 60 * 1000;
    return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  });

  useEffect(() => {
    if (stopped) return undefined;

    const endMs = new Date(startedAt).getTime() + durationMinutes * 60 * 1000;

    const tick = () => {
      const secs = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs === 0) {
        onTimeout?.();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [startedAt, durationMinutes, onTimeout, stopped]);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isLow = remainingSeconds <= 120 && remainingSeconds > 0;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold ${
        remainingSeconds === 0
          ? 'border-red-200 bg-red-50 text-red-700'
          : isLow
            ? 'border-amber-200 bg-amber-50 text-amber-800'
            : 'border-slate-200 bg-white text-slate-800'
      }`}
    >
      {isLow || remainingSeconds === 0 ? (
        <AlertTriangle className="h-4 w-4 shrink-0" />
      ) : (
        <Clock className="h-4 w-4 shrink-0 text-blue-600" />
      )}
      <span>Remaining: {formatted}</span>
    </div>
  );
}
