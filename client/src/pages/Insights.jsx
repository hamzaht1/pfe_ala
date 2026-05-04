import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import LoadingSkeleton from '../components/ui/LoadingSkeleton.jsx';
import {
  fetchGapAnalysis,
  selectGapsAnsweredTotal,
  selectGapsCached,
  selectGapsError,
  selectGapsStatus,
  selectGapsSummary,
  selectGapsTopics,
} from '../features/gaps/gapsSlice.js';
import {
  fetchCourseRecommendations,
  selectRecommendations,
  selectRecommendationsCached,
  selectRecommendationsError,
  selectRecommendationsStatus,
} from '../features/recommendations/recommendationsSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const SEVERITY_STYLE = {
  low: 'bg-green-100 text-green-700',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-red-100 text-red-700',
};

const SEVERITY_LABEL = {
  low: 'Faible',
  medium: 'Moyenne',
  high: 'Élevée',
};

export default function Insights() {
  usePageTitle('Mes insights');
  const dispatch = useDispatch();

  const recos = useSelector(selectRecommendations);
  const recosStatus = useSelector(selectRecommendationsStatus);
  const recosCached = useSelector(selectRecommendationsCached);
  const recosError = useSelector(selectRecommendationsError);

  const gapSummary = useSelector(selectGapsSummary);
  const gapTopics = useSelector(selectGapsTopics);
  const gapAnsweredTotal = useSelector(selectGapsAnsweredTotal);
  const gapStatus = useSelector(selectGapsStatus);
  const gapCached = useSelector(selectGapsCached);
  const gapError = useSelector(selectGapsError);

  useEffect(() => {
    if (recosStatus === 'idle') dispatch(fetchCourseRecommendations({ topK: 3 }));
    if (gapStatus === 'idle') dispatch(fetchGapAnalysis());
  }, [dispatch, recosStatus, gapStatus]);

  function refreshAll() {
    dispatch(fetchCourseRecommendations({ topK: 3, refresh: true }));
    dispatch(fetchGapAnalysis({ refresh: true }));
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Mes insights' },
          ]}
        />
        <div className="flex items-center justify-between mb-6">
          <Link to="/dashboard" className="text-sm text-slate-600 hover:underline">
            &larr; Tableau de bord
          </Link>
          <button
            type="button"
            onClick={refreshAll}
            disabled={recosStatus === 'loading' || gapStatus === 'loading'}
            className="text-sm border border-slate-300 hover:border-brand-500 rounded-lg px-3 py-1.5 disabled:opacity-50"
          >
            ↻ Tout recalculer
          </button>
        </div>

        <header className="mb-8">
          <h1 className="text-2xl font-bold text-brand-700 mb-1">
            Tes insights formation
          </h1>
          <p className="text-sm text-slate-500">
            Synthèse IA — recommandations et lacunes diagnostiquées à partir de
            tes quiz.
          </p>
        </header>

        {/* Synthèse */}
        <section className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-brand-100">
          <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">
            Synthèse globale
          </p>
          {gapStatus === 'loading' && (
            <LoadingSkeleton variant="text" count={3} />
          )}
          {gapStatus === 'error' && (
            <p className="text-sm text-red-600">{gapError}</p>
          )}
          {gapStatus === 'ok' && (
            <>
              <p className="text-slate-700 leading-relaxed">{gapSummary}</p>
              <p className="text-xs text-slate-400 mt-2">
                {gapAnsweredTotal} réponse{gapAnsweredTotal > 1 ? 's' : ''} analysée
                {gapAnsweredTotal > 1 ? 's' : ''}
                {gapCached && ' · cache 24h'}
              </p>
            </>
          )}
        </section>

        {/* Recommandations */}
        <section className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="font-semibold text-slate-800 mb-3">
            Cours recommandés pour toi
          </h2>
          {recosStatus === 'loading' && (
            <LoadingSkeleton variant="card" count={3} />
          )}
          {recosStatus === 'error' && (
            <p className="text-sm text-red-600">{recosError}</p>
          )}
          {recosStatus === 'ok' && recos.length === 0 && (
            <p className="text-sm text-slate-500">
              Pas de cours à recommander — la bibliothèque est peut-être vide
              ou tu as déjà tout terminé.
            </p>
          )}
          {recosStatus === 'ok' && recos.length > 0 && (
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {recos.map((rec) => (
                <li
                  key={rec.course._id}
                  className="border border-slate-200 rounded-lg hover:shadow-md transition"
                >
                  <Link
                    to={`/library/${rec.course.slug}`}
                    className="block p-4 h-full"
                  >
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-slate-800 leading-tight">
                        {rec.course.title}
                      </h3>
                      <span className="text-xs font-bold text-brand-600">
                        {rec.score}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-2">
                      {rec.course.domaine} · {rec.course.niveau}
                    </p>
                    <p className="text-sm text-slate-600 leading-snug">
                      {rec.reason}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {recosCached && recosStatus === 'ok' && (
            <p className="text-[10px] text-slate-400 mt-3">cache 6h</p>
          )}
        </section>

        {/* Lacunes */}
        <section className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="font-semibold text-slate-800 mb-3">Tes lacunes principales</h2>
          {gapStatus === 'ok' && gapTopics.length === 0 && (
            <EmptyState
              icon="🎯"
              title="Aucune lacune notable"
              description="Excellent ! Continue à pratiquer pour maintenir ton niveau."
            />
          )}
          {gapStatus === 'ok' && gapTopics.length > 0 && (
            <ul className="space-y-4">
              {gapTopics.map((t, i) => (
                <li key={i} className="border-l-4 border-slate-200 pl-4">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-medium text-slate-800">{t.topic}</h3>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        SEVERITY_STYLE[t.severity] || 'bg-slate-100'
                      }`}
                    >
                      {SEVERITY_LABEL[t.severity] || t.severity}
                    </span>
                    <span className="text-xs text-slate-400">
                      {t.errorRate}% d'erreurs
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mb-2">{t.why}</p>
                  {t.recommendedModules?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {t.recommendedModules.map((m) => (
                        <Link
                          key={m._id}
                          to={
                            m.courseSlug
                              ? `/library/${m.courseSlug}`
                              : `/quiz/${m._id}`
                          }
                          className="text-xs bg-brand-50 hover:bg-brand-100 text-brand-700 px-2 py-1 rounded transition"
                        >
                          → Rejouer {m.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
