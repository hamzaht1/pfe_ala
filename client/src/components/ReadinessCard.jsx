import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
  fetchReadiness,
  selectReadinessForCourse,
} from '../features/readiness/readinessSlice.js';

const STATUS_THEME = {
  not_ready: {
    bg: 'from-danger-500 to-danger-600',
    badge: 'badge-danger',
    label: 'Pas prêt',
  },
  almost_ready: {
    bg: 'from-warning-500 to-warning-600',
    badge: 'badge-warning',
    label: 'Presque prêt',
  },
  ready: {
    bg: 'from-info-500 to-info-600',
    badge: 'badge-info',
    label: 'Prêt à valider',
  },
  validated: {
    bg: 'from-success-500 to-success-600',
    badge: 'badge-success',
    label: 'Cours validé',
  },
};

export default function ReadinessCard({ courseId }) {
  const dispatch = useDispatch();
  const { data, status, error } = useSelector(selectReadinessForCourse(courseId));

  useEffect(() => {
    if (courseId && status === 'idle') {
      dispatch(fetchReadiness({ courseId }));
    }
  }, [dispatch, courseId, status]);

  if (status === 'loading' || status === 'idle') {
    return (
      <div className="card p-5 text-sm text-ink-500">
        Calcul du score readiness…
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="card p-5 text-sm text-danger-600">
        {error || 'Erreur readiness'}
      </div>
    );
  }

  if (!data) return null;

  const theme = STATUS_THEME[data.status] || STATUS_THEME.not_ready;

  return (
    <div className="card overflow-hidden">
      <div
        className={`p-5 bg-gradient-to-br ${theme.bg} text-white relative`}
      >
        <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10" />
        <div className="relative flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide opacity-80">
              Readiness
            </p>
            <p className="text-2xl font-bold leading-tight">{theme.label}</p>
          </div>
          <div className="text-right">
            <p className="text-4xl font-bold leading-none">{data.score}</p>
            <p className="text-xs opacity-80">/100</p>
          </div>
        </div>
      </div>
      <div className="p-5">
        <p className="text-sm text-ink-700 leading-relaxed mb-4">
          {data.explanation}
        </p>
        {data.nextActions?.length > 0 && (
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-400 mb-2">
              Prochaines actions
            </p>
            <ul className="space-y-1.5">
              {data.nextActions.map((a, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-ink-700">
                  <span className="mt-1 w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center gap-3 mt-4 pt-4 border-t border-ink-100 text-xs text-ink-400">
          <button
            type="button"
            onClick={() => dispatch(fetchReadiness({ courseId, refresh: true }))}
            className="hover:text-brand-600"
          >
            ↻ Recalculer
          </button>
          {data.cached && <span>cache 12h</span>}
        </div>
      </div>
    </div>
  );
}
