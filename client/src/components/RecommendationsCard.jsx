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
  if (score >= 80) return 'bg-green-100 text-green-700';
  if (score >= 60) return 'bg-amber-100 text-amber-700';
  return 'bg-slate-100 text-slate-600';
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
    <div className="bg-white rounded-xl shadow-sm p-5 border border-brand-200">
      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold text-brand-700">Recommandations IA</p>
        <button
          type="button"
          onClick={() =>
            dispatch(fetchCourseRecommendations({ topK: 3, refresh: true }))
          }
          disabled={status === 'loading'}
          className="text-xs text-slate-500 hover:text-brand-600 disabled:opacity-50"
          title="Recalculer maintenant"
        >
          ↻
        </button>
      </div>

      {status === 'loading' && (
        <p className="text-sm text-slate-500">Analyse en cours…</p>
      )}

      {status === 'error' && (
        <p className="text-sm text-red-600">{error || 'Erreur'}</p>
      )}

      {status === 'ok' && items.length === 0 && (
        <p className="text-sm text-slate-500">
          Pas encore assez de cours publiés pour recommander.
        </p>
      )}

      {status === 'ok' && items.length > 0 && (
        <ul className="space-y-3">
          {items.map((rec) => (
            <li key={rec.course._id} className="text-sm">
              <Link
                to={`/library/${rec.course.slug}`}
                className="block hover:bg-brand-50 -mx-2 px-2 py-1 rounded transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-slate-800 leading-tight">
                    {rec.course.title}
                  </span>
                  <span
                    className={`text-xs font-semibold px-1.5 py-0.5 rounded ${SCORE_BADGE(rec.score)}`}
                  >
                    {rec.score}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  {rec.reason}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {cached && status === 'ok' && (
        <p className="text-[10px] text-slate-400 mt-3">cache 6h</p>
      )}
    </div>
  );
}
