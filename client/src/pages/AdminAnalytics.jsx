import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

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
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Admin', to: '/admin' },
            { label: 'Analytics' },
          ]}
        />
        <div className="flex items-center justify-between mb-6">
          <Link to="/admin" className="text-sm text-slate-600 hover:underline">
            &larr; Espace admin
          </Link>
          <button
            type="button"
            onClick={() => dispatch(fetchAdminAnalytics())}
            disabled={status === 'loading'}
            className="text-sm border border-slate-300 hover:border-purple-500 rounded-lg px-3 py-1.5 disabled:opacity-50"
          >
            ↻ Rafraîchir
          </button>
        </div>

        <header className="mb-8">
          <h1 className="text-2xl font-bold text-purple-700 mb-1">
            Analytics plateforme
          </h1>
          <p className="text-sm text-slate-500">
            Vue d'ensemble : usage, complétion, lacunes globales.
          </p>
        </header>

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
            <Section title="Vue générale">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Stat
                  label="Utilisateurs actifs"
                  value={data.users?.active}
                  hint={`${data.users?.total} total`}
                />
                <Stat
                  label="Cours publiés"
                  value={data.courses?.published}
                  hint={`${data.courses?.draft} brouillon${data.courses?.draft > 1 ? 's' : ''}`}
                />
                <Stat
                  label="Quiz 30 j"
                  value={data.activity?.completedLast30d}
                />
                <Stat
                  label="Score moyen 30 j"
                  value={
                    data.activity?.avgScoreLast30d != null
                      ? `${data.activity.avgScoreLast30d}/100`
                      : '—'
                  }
                />
              </div>
            </Section>

            <Section title="Activité 30 derniers jours">
              <ActivityChart data={data.activity?.byDay || []} />
            </Section>

            <Section title="Complétion par cours">
              <CompletionTable rows={data.coursesCompletion || []} />
            </Section>

            <Section title="Modules les plus difficiles (taux d'erreur global)">
              <WeakModulesTable rows={data.weakModules || []} />
            </Section>

            <Section title="Top apprenants">
              <TopPerformers rows={data.topPerformers || []} />
            </Section>

            <p className="text-xs text-slate-400">
              Généré : {data.generatedAt ? new Date(data.generatedAt).toLocaleString('fr-FR') : '—'}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="bg-white rounded-xl shadow-sm p-5 mb-5">
      <h2 className="font-semibold text-slate-800 mb-3">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="border border-slate-200 rounded-lg p-3">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-2xl font-bold text-slate-800">
        {value != null ? value : '—'}
      </p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function ActivityChart({ data }) {
  if (data.length === 0) {
    return (
      <p className="text-sm text-slate-500">Aucune session terminée sur 30 j.</p>
    );
  }
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div>
      <div className="flex items-end gap-1 h-32 border-b border-slate-200">
        {data.map((d) => (
          <div
            key={d.date}
            className="flex-1 bg-purple-200 hover:bg-purple-400 transition relative group"
            style={{ height: `${(d.count / max) * 100}%` }}
            title={`${d.date} — ${d.count} sessions, score moyen ${d.avgScore ?? '—'}`}
          />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-slate-400 mt-1">
        <span>{data[0].date}</span>
        <span>{data[data.length - 1].date}</span>
      </div>
    </div>
  );
}

function CompletionTable({ rows }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">—</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-500 border-b border-slate-200">
            <th className="text-left py-2 font-medium">Cours</th>
            <th className="text-right py-2 font-medium">Inscrits</th>
            <th className="text-right py-2 font-medium">Complétés</th>
            <th className="text-right py-2 font-medium">Taux</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.courseId} className="border-b border-slate-100">
              <td className="py-2">
                {r.title}{' '}
                <span className="text-xs text-slate-400">· {r.domaine}</span>
              </td>
              <td className="text-right">{r.enrolled}</td>
              <td className="text-right">{r.completed}</td>
              <td className="text-right font-medium">
                {r.completionRate != null ? `${r.completionRate}%` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WeakModulesTable({ rows }) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">Pas assez de données.</p>;
  }
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.moduleId}
          className="flex items-center justify-between text-sm border-b border-slate-100 pb-2"
        >
          <div className="min-w-0">
            <p className="font-medium text-slate-800 truncate">{r.title}</p>
            <p className="text-xs text-slate-400">
              {r.courseTitle ? `${r.courseTitle} · ` : ''}
              {r.answered} réponses
            </p>
          </div>
          <span className="text-sm font-bold text-red-600 ml-3">
            {r.errorRate}%
          </span>
        </li>
      ))}
    </ul>
  );
}

function TopPerformers({ rows }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">—</p>;
  return (
    <ol className="space-y-2">
      {rows.map((r, i) => (
        <li
          key={r.userId}
          className="flex items-center justify-between text-sm"
        >
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-400 w-5">
              {i + 1}.
            </span>
            <div>
              <p className="font-medium text-slate-800">{r.fullName}</p>
              <p className="text-xs text-slate-400">
                {r.jobTitle || '—'}
                {r.department ? ` · ${r.department}` : ''}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium">{r.completedCount} modules</p>
            <p className="text-xs text-slate-500">moy. {r.avgBestScore ?? '—'}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
