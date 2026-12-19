import { useEffect, useState } from 'react';
import { Map, RefreshCw, Clock, FolderGit2, BookOpen } from 'lucide-react';
import {
  getLearningRoadmap,
  generateLearningRoadmap,
  updateRoadmapTopicProgress,
} from '../services/api.js';
import SkillBadge from '../components/SkillBadge.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const PRIORITY_GROUPS = [
  {
    key: 'High',
    title: 'High Priority – Immediate Attention',
    badgeVariant: 'red',
  },
  {
    key: 'Medium',
    title: 'Medium Priority – Core Improvements',
    badgeVariant: 'amber',
  },
  {
    key: 'Low',
    title: 'Low Priority – Advanced Preparation',
    badgeVariant: 'blue',
  },
];

const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export default function LearningRoadmap() {
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [roadmap, setRoadmap] = useState(null);
  const [updatingTopicId, setUpdatingTopicId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getLearningRoadmap();
        if (active) setRoadmap(data.roadmap);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to load learning roadmap.');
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

  const handleRegenerate = async () => {
    setRegenerating(true);
    setError('');
    try {
      const data = await generateLearningRoadmap({
        targetRole: roadmap?.targetRole || '',
      });
      setRoadmap(data.roadmap);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to regenerate learning roadmap.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleStatusChange = async (topicId, newStatus) => {
    setUpdatingTopicId(topicId);
    setError('');
    try {
      const data = await updateRoadmapTopicProgress(topicId, newStatus);
      setRoadmap((prev) => ({
        ...prev,
        topics: prev.topics.map((t) =>
          t.topicId === topicId ? data.topic : t
        ),
      }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update topic progress.');
    } finally {
      setUpdatingTopicId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Building your personalized learning roadmap..." />;
  }

  const topics = roadmap?.topics || [];
  const completedCount = topics.filter((t) => t.status === 'completed').length;
  const progressPct =
    topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Map className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Personalized Learning Roadmap
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Target Role:{' '}
                <span className="font-semibold text-slate-700">
                  {roadmap?.targetRole}
                </span>{' '}
                • {completedCount}/{topics.length} topics completed ({progressPct}%)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} />
            {regenerating ? 'Regenerating...' : 'Regenerate Roadmap'}
          </button>
        </div>

        {roadmap?.summary && (
          <p className="mt-4 text-sm leading-relaxed text-slate-600">{roadmap.summary}</p>
        )}

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <ErrorMessage message={error} />

      {PRIORITY_GROUPS.map((group) => {
        const groupTopics = topics.filter((t) => t.priority === group.key);
        if (groupTopics.length === 0) return null;

        return (
          <section key={group.key} className="space-y-4">
            <div className="flex items-center gap-2">
              <SkillBadge label={group.key} variant={group.badgeVariant} />
              <h2 className="text-base font-bold text-slate-900">{group.title}</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {groupTopics.map((topic) => (
                <div
                  key={topic.topicId}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold text-blue-600">
                          Step #{topic.learningOrder}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">
                          {topic.title}
                        </h3>
                      </div>

                      <select
                        value={topic.status}
                        disabled={updatingTopicId === topic.topicId}
                        onChange={(e) =>
                          handleStatusChange(topic.topicId, e.target.value)
                        }
                        className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600">
                      <span className="font-semibold text-slate-800">Why important:</span>{' '}
                      {topic.whyImportant}
                    </p>

                    {topic.currentWeakness && (
                      <p className="text-xs leading-relaxed text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                        <span className="font-semibold">Identified gap:</span>{' '}
                        {topic.currentWeakness}
                      </p>
                    )}

                    {topic.practicalExercises?.length > 0 && (
                      <div>
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                          Practical Exercises
                        </p>
                        <ul className="space-y-1 text-xs text-slate-600">
                          {topic.practicalExercises.map((ex, i) => (
                            <li key={i}>• {ex}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {topic.suggestedProjects?.length > 0 && (
                      <div>
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <FolderGit2 className="h-3.5 w-3.5 text-indigo-600" />
                          Suggested Projects
                        </p>
                        <ul className="space-y-1 text-xs text-slate-600">
                          {topic.suggestedProjects.map((pr, i) => (
                            <li key={i}>• {pr}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Estimated duration: {topic.estimatedDuration}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
