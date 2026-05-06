import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
  ActivityAreaChart,
  CompletionBarChart,
  DomainePieChart,
  Sparkline,
} from '../components/charts/AnalyticsCharts.jsx';
import Icon from '../components/layout/Icon.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import ErrorBanner from '../components/ui/ErrorBanner.jsx';
import LoadingSkeleton from '../components/ui/LoadingSkeleton.jsx';
import {
  fetchAdminAnalytics,
  selectAnalytics,
  selectAnalyticsError,
  selectAnalyticsStatus,
} from '../features/analytics/analyticsSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

export default function AdminAnalytics() {
  usePageTitle('Analytics admin');
  const dispatch = useDispatch();
  const data = useSelector(selectAnalytics);
  const status = useSelector(selectAnalyticsStatus);
  const error = useSelector(selectAnalyticsError);

  useEffect(() => {
    if (status === 'idle') dispatch(fetchAdminAnalytics());
  }, [dispatch, status]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Tableau de bord', to: '/dashboard' },
              { label: 'Admin', to: '/admin' },
              { label: 'Analytics' },
            ]}
          />
          <h1 className="text-2xl font-bold text-ink-800">Analytics plateforme</h1>
          <p className="text-sm text-ink-500 mt-1">
            Vue d'ensemble : usage, complétion, lacunes globales.
          </p>
        </div>
        <button
          type="button"
          onClick={() => dispatch(fetchAdminAnalytics())}
          disabled={status === 'loading'}
          className="btn-secondary shrink-0"
        >
          ↻ Rafraîchir
        </button>
      </div>

      {status === 'loading' && (
        <div className="space-y-4">
          <LoadingSkeleton variant="card" count={4} />
          <LoadingSkeleton variant="list" count={5} />
        </div>
      )}
      {status === 'error' && (
        <ErrorBanner
          message={error}
          onRetry={() => dispatch(fetchAdminAnalytics())}
        />
      )}

      {data && (
        <>
          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat
              icon="admin"
              color="brand"
              label="Utilisateurs actifs"
              value={data.users?.active}
              hint={`${data.users?.total} total`}
            />
            <Stat
              icon="courses"
              color="info"
              label="Cours publiés"
              value={data.courses?.published}
              hint={`${data.courses?.draft} brouillon${data.courses?.draft > 1 ? 's' : ''}`}
            />
            <Stat
              icon="dashboard"
              color="success"
              label="Quiz 30 j"
              value={data.activity?.completedLast30d}
              sparkData={(data.activity?.byDay || []).map((d) => ({
                date: d.date,
                value: d.count,
              }))}
              sparkColor="#28c76f"
              sparkHint="aucune session"
            />
            <Stat
              icon="analytics"
              color="warning"
              label="Score moyen 30 j"
              value={
                data.activity?.avgScoreLast30d != null
                  ? `${data.activity.avgScoreLast30d}/100`
                  : '—'
              }
              sparkData={(data.activity?.byDay || [])
                .filter((d) => d.avgScore != null)
                .map((d) => ({ date: d.date, value: d.avgScore }))}
              sparkColor="#ff9f43"
              sparkHint="aucun score"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Section title="Activité 30 derniers jours">
                <ActivityAreaChart data={data.activity?.byDay || []} />
              </Section>
            </div>
            <Section title="Cours par domaine">
              <DomainePieChart byDomaine={data.courses?.byDomaine} />
            </Section>
          </div>

          <Section title="Complétion par cours (top 8)">
            <CompletionBarChart rows={data.coursesCompletion || []} />
          </Section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Section title="Détail complétion">
              <CompletionTable rows={data.coursesCompletion || []} />
            </Section>
            <Section title="Modules les plus difficiles">
              <WeakModulesTable rows={data.weakModules || []} />
            </Section>
          </div>

          <Section title="Top apprenants">
            <TopPerformers rows={data.topPerformers || []} />
          </Section>

          <p className="text-xs text-ink-400">
            Généré :{' '}
            {data.generatedAt
              ? new Date(data.generatedAt).toLocaleString('fr-FR')
              : '—'}
          </p>
        </>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="card p-6">
      <h2 className="text-base font-semibold text-ink-800 mb-4">{title}</h2>
      {children}
    </section>
  );
}

const STAT_BG = {
  brand: 'bg-brand-100 text-brand-600',
  success: 'bg-success-100 text-success-500',
  warning: 'bg-warning-100 text-warning-500',
  info: 'bg-info-100 text-info-500',
  danger: 'bg-danger-100 text-danger-500',
};

function Stat({
  icon,
  color = 'brand',
  label,
  value,
  hint,
  sparkData,
  sparkColor,
  sparkHint,
}) {
  return (
    <div className="card p-5 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div
          className={`w-11 h-11 rounded-lg flex items-center justify-center ${STAT_BG[color]}`}
        >
          <Icon name={icon} size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-ink-400 truncate">
            {label}
          </p>
          <p className="text-xl font-bold text-ink-800 leading-tight">
            {value != null ? value : '—'}
          </p>
          {hint && <p className="text-xs text-ink-500 truncate">{hint}</p>}
        </div>
      </div>
      {sparkData !== undefined && (
        <Sparkline
          data={sparkData}
          color={sparkColor}
          height={32}
          hint={sparkHint}
        />
      )}
    </div>
  );
}

function CompletionTable({ rows }) {
  if (rows.length === 0) return <p className="text-sm text-ink-500">—</p>;
  return (
    <div className="overflow-x-auto -mx-2">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-ink-400 border-b border-ink-200">
            <th className="text-left py-2 px-2 font-medium">Cours</th>
            <th className="text-right py-2 px-2 font-medium">Inscrits</th>
            <th className="text-right py-2 px-2 font-medium">Complétés</th>
            <th className="text-right py-2 px-2 font-medium">Taux</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.courseId} className="border-b border-ink-100 last:border-0">
              <td className="py-2.5 px-2">
                <p className="font-medium text-ink-800">{r.title}</p>
                <p className="text-xs text-ink-400">{r.domaine}</p>
              </td>
              <td className="text-right py-2.5 px-2 text-ink-700">{r.enrolled}</td>
              <td className="text-right py-2.5 px-2 text-ink-700">{r.completed}</td>
              <td className="text-right py-2.5 px-2">
                <CompletionPct value={r.completionRate} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CompletionPct({ value }) {
  if (value == null) return <span className="text-ink-400">—</span>;
  const tone =
    value >= 70 ? 'badge-success' : value >= 40 ? 'badge-warning' : 'badge-danger';
  return <span className={tone}>{value}%</span>;
}

function WeakModulesTable({ rows }) {
  if (rows.length === 0) {
    return <p className="text-sm text-ink-500">Pas assez de données.</p>;
  }
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li
          key={r.moduleId}
          className="flex items-center justify-between gap-3 text-sm"
        >
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink-800 truncate">{r.title}</p>
            <p className="text-xs text-ink-400">
              {r.courseTitle ? `${r.courseTitle} · ` : ''}
              {r.answered} réponses
            </p>
            <div className="mt-1.5 h-1.5 bg-ink-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-danger-500 rounded-full"
                style={{ width: `${r.errorRate}%` }}
              />
            </div>
          </div>
          <span className="text-sm font-bold text-danger-600 ml-3 shrink-0 tabular-nums">
            {r.errorRate}%
          </span>
        </li>
      ))}
    </ul>
  );
}

function TopPerformers({ rows }) {
  if (rows.length === 0) return <p className="text-sm text-ink-500">—</p>;
  return (
    <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {rows.map((r, i) => (
        <li key={r.userId} className="card p-4 text-center">
          <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white font-bold relative">
            {(r.fullName || '?')
              .split(' ')
              .map((s) => s[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-warning-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-card">
              {i + 1}
            </span>
          </div>
          <p className="text-sm font-medium text-ink-800 truncate">
            {r.fullName}
          </p>
          <p className="text-xs text-ink-400 truncate">
            {r.jobTitle || '—'}
          </p>
          <p className="text-xs text-ink-500 mt-2">
            {r.completedCount} modules · {r.avgBestScore ?? '—'}/100
          </p>
        </li>
      ))}
    </ol>
  );
}
