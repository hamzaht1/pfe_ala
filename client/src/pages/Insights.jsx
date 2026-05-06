import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import { DomainRadarChart } from '../components/charts/AnalyticsCharts.jsx';
import Icon from '../components/layout/Icon.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import LoadingSkeleton from '../components/ui/LoadingSkeleton.jsx';
import {
  fetchDomainMastery,
  fetchGapAnalysis,
  selectDomains,
  selectDomainStatus,
  selectDomainTotalAnswered,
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

const SEVERITY_BADGE = {
  low: 'badge-success',
  medium: 'badge-warning',
  high: 'badge-danger',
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

  const domains = useSelector(selectDomains);
  const domainStatus = useSelector(selectDomainStatus);
  const domainTotal = useSelector(selectDomainTotalAnswered);

  useEffect(() => {
    if (recosStatus === 'idle') dispatch(fetchCourseRecommendations({ topK: 3 }));
    if (gapStatus === 'idle') dispatch(fetchGapAnalysis());
    if (domainStatus === 'idle') dispatch(fetchDomainMastery());
  }, [dispatch, recosStatus, gapStatus, domainStatus]);

  function refreshAll() {
    dispatch(fetchCourseRecommendations({ topK: 3, refresh: true }));
    dispatch(fetchGapAnalysis({ refresh: true }));
    dispatch(fetchDomainMastery());
  }

  const isLoading = recosStatus === 'loading' || gapStatus === 'loading';

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Tableau de bord', to: '/dashboard' },
              { label: 'Mes insights' },
            ]}
          />
          <h1 className="text-2xl font-bold text-ink-800">Mes insights formation</h1>
          <p className="text-sm text-ink-500 mt-1">
            Synthèse IA — recommandations et lacunes diagnostiquées à partir de
            tes quiz.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={isLoading}
          className="btn-secondary shrink-0"
        >
          ↻ Tout recalculer
        </button>
      </div>

      {/* Synthèse globale — gradient hero */}
      <div className="card overflow-hidden bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 text-white">
        <div className="p-6 relative">
          <div className="absolute -right-8 -top-8 w-48 h-48 rounded-full bg-white/10" />
          <div className="absolute -right-16 -bottom-16 w-64 h-64 rounded-full bg-white/5" />
          <div className="relative">
            <p className="text-xs uppercase tracking-wide text-white/80 mb-2">
              Synthèse globale
            </p>
            {gapStatus === 'loading' && (
              <LoadingSkeleton variant="text" count={3} />
            )}
            {gapStatus === 'error' && (
              <p className="text-sm text-white/90">{gapError}</p>
            )}
            {gapStatus === 'ok' && (
              <>
                <p className="text-lg leading-relaxed max-w-3xl">{gapSummary}</p>
                <p className="text-xs text-white/70 mt-3">
                  {gapAnsweredTotal} réponse{gapAnsweredTotal > 1 ? 's' : ''} analysée
                  {gapAnsweredTotal > 1 ? 's' : ''}
                  {gapCached && ' · cache 24h'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Maîtrise par domaine — radar */}
      <section className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-ink-800">
              Ma maîtrise par domaine
            </h2>
            <p className="text-xs text-ink-500">
              Taux de bonnes réponses sur les 6 grands domaines de maintenance.
            </p>
          </div>
          {domainStatus === 'ok' && domainTotal > 0 && (
            <span className="badge-neutral">{domainTotal} réponses</span>
          )}
        </div>
        {domainStatus === 'loading' && (
          <div className="h-80 flex items-center justify-center text-ink-500 text-sm">
            Calcul en cours…
          </div>
        )}
        {domainStatus === 'ok' && domainTotal === 0 && (
          <EmptyState
            icon="🎯"
            title="Pas encore de quiz joué"
            description="Termine un premier quiz pour voir ton profil de compétences se dessiner."
          />
        )}
        {domainStatus === 'ok' && domainTotal > 0 && (
          <DomainRadarChart domains={domains} />
        )}
      </section>

      {/* Recommandations */}
      <section className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-ink-800">
              Cours recommandés pour toi
            </h2>
            <p className="text-xs text-ink-500">
              Les plus pertinents selon ton profil et ton historique.
            </p>
          </div>
          {recosCached && recosStatus === 'ok' && (
            <span className="badge-neutral">cache 6h</span>
          )}
        </div>

        {recosStatus === 'loading' && <LoadingSkeleton variant="card" count={3} />}
        {recosStatus === 'error' && (
          <p className="text-sm text-danger-600">{recosError}</p>
        )}
        {recosStatus === 'ok' && recos.length === 0 && (
          <p className="text-sm text-ink-500">
            Pas de cours à recommander — la bibliothèque est peut-être vide ou tu
            as déjà tout terminé.
          </p>
        )}
        {recosStatus === 'ok' && recos.length > 0 && (
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recos.map((rec) => (
              <li key={rec.course._id}>
                <Link
                  to={`/library/${rec.course.slug}`}
                  className="card card-hover p-4 block h-full"
                >
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <h3 className="font-semibold text-ink-800 leading-tight line-clamp-2">
                      {rec.course.title}
                    </h3>
                    <span className="text-lg font-bold text-brand-500 shrink-0">
                      {rec.score}
                    </span>
                  </div>
                  <p className="text-xs text-ink-400 mb-2">
                    {rec.course.domaine} · {rec.course.niveau}
                  </p>
                  <p className="text-sm text-ink-600 leading-snug line-clamp-3">
                    {rec.reason}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Lacunes */}
      <section className="card p-6">
        <h2 className="text-base font-semibold text-ink-800 mb-4">
          Tes lacunes principales
        </h2>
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
              <li
                key={i}
                className="border-l-4 border-brand-500 bg-ink-50 rounded-r-md pl-4 pr-3 py-3"
              >
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h3 className="font-semibold text-ink-800">{t.topic}</h3>
                  <span className={SEVERITY_BADGE[t.severity] || 'badge-neutral'}>
                    {SEVERITY_LABEL[t.severity] || t.severity}
                  </span>
                  <span className="text-xs text-ink-400">
                    {t.errorRate}% d'erreurs
                  </span>
                </div>
                <p className="text-sm text-ink-600 mb-2">{t.why}</p>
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
                        className="inline-flex items-center gap-1 text-xs bg-card hover:bg-brand-50 text-brand-600 border border-brand-200 px-2.5 py-1 rounded-md transition"
                      >
                        <Icon name="reviews" size={12} />
                        Rejouer {m.title}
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
  );
}
