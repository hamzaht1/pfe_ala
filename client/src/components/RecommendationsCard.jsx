import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import {
  fetchCourseRecommendations,
  selectRecommendations,
  selectRecommendationsCached,
  selectRecommendationsError,
  selectRecommendationsStatus,
} from '../features/recommendations/recommendationsSlice.js';

const SCORE_BADGE = (score) => {
  if (score >= 80) return 'badge-success';
  if (score >= 60) return 'badge-warning';
  return 'badge-neutral';
};

export default function RecommendationsCard() {
  const dispatch = useDispatch();
  const items = useSelector(selectRecommendations);
  const status = useSelector(selectRecommendationsStatus);
  const cached = useSelector(selectRecommendationsCached);
  const error = useSelector(selectRecommendationsError);

  useEffect(() => {
    if (status === 'idle') dispatch(fetchCourseRecommendations({ topK: 3 }));
  }, [dispatch, status]);

  return (
    <div className="card p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-ink-800">Recommandations IA</h2>
        <button
          type="button"
          onClick={() =>
            dispatch(fetchCourseRecommendations({ topK: 3, refresh: true }))
          }
          disabled={status === 'loading'}
          className="text-xs text-ink-400 hover:text-brand-600 disabled:opacity-50"
          title="Recalculer maintenant"
        >
          ↻
        </button>
      </div>

      {status === 'loading' && (
        <p className="text-sm text-ink-500">Analyse en cours…</p>
      )}

      {status === 'error' && (
        <p className="text-sm text-danger-600">{error || 'Erreur'}</p>
      )}

      {status === 'ok' && items.length === 0 && (
        <p className="text-sm text-ink-500">
          Pas encore assez de cours publiés pour recommander.
        </p>
      )}

      {status === 'ok' && items.length > 0 && (
        <ul className="space-y-3 flex-1">
          {items.map((rec) => (
            <li key={rec.course._id}>
              <Link
                to={`/library/${rec.course.slug}`}
                className="block p-3 -mx-2 rounded-md hover:bg-ink-50 transition"
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className="font-medium text-sm text-ink-800 leading-tight line-clamp-2">
                    {rec.course.title}
                  </span>
                  <span className={SCORE_BADGE(rec.score)}>{rec.score}</span>
                </div>
                <p className="text-xs text-ink-500 line-clamp-2">{rec.reason}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {cached && status === 'ok' && (
        <p className="text-[10px] text-ink-400 mt-3">cache 6h</p>
      )}
    </div>
  );
}
