import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
  fetchReadiness,
  selectReadinessForCourse,
} from '../features/readiness/readinessSlice.js';

const STATUS_STYLE = {
  not_ready: 'bg-red-100 text-red-700 border-red-200',
  almost_ready: 'bg-amber-100 text-amber-700 border-amber-200',
  ready: 'bg-blue-100 text-blue-700 border-blue-200',
  validated: 'bg-green-100 text-green-700 border-green-200',
};

const STATUS_LABEL = {
  not_ready: 'Pas prêt',
  almost_ready: 'Presque prêt',
  ready: 'Prêt à valider',
  validated: 'Cours validé',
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
      <div className="bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-500">
        Calcul du score readiness…
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-5 text-sm text-red-600">
        {error || 'Erreur readiness'}
      </div>
    );
  }

  if (!data) return null;

  const styleClass = STATUS_STYLE[data.status] || STATUS_STYLE.not_ready;

  return (
    <div className={`border rounded-xl p-5 ${styleClass}`}>
      <div className="flex items-baseline justify-between mb-2">
        <p className="font-semibold">{STATUS_LABEL[data.status] || data.status}</p>
        <p className="text-2xl font-bold">{data.score}/100</p>
      </div>
      <p className="text-sm leading-snug mb-3">{data.explanation}</p>

      {data.nextActions?.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-75 mb-1">
            Prochaines actions
          </p>
          <ul className="text-sm space-y-1 pl-4 list-disc">
            {data.nextActions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-3 mt-3 text-xs opacity-70">
        <button
          type="button"
          onClick={() => dispatch(fetchReadiness({ courseId, refresh: true }))}
          className="hover:underline"
        >
          ↻ Recalculer
        </button>
        {data.cached && <span>cache 12h</span>}
      </div>
    </div>
  );
}
