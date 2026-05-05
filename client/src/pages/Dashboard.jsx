import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import Icon from '../components/layout/Icon.jsx';
import RecommendationsCard from '../components/RecommendationsCard.jsx';
import { selectUser } from '../features/auth/authSlice.js';
import {
  fetchDueReviews,
  selectDueReviews,
  selectDueTotal,
} from '../features/reviews/reviewsSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

export default function Dashboard() {
  usePageTitle('Tableau de bord');
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const dueReviews = useSelector(selectDueReviews);
  const dueTotal = useSelector(selectDueTotal);

  useEffect(() => {
    dispatch(fetchDueReviews());
  }, [dispatch]);

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="card p-6 bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 text-white relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-48 h-48 rounded-full bg-white/10" />
        <div className="absolute -right-16 -bottom-16 w-64 h-64 rounded-full bg-white/5" />
        <div className="relative">
          <p className="text-sm text-white/80">Content de te revoir,</p>
          <h1 className="text-3xl font-bold mt-1">{user?.firstName} 👋</h1>
          <p className="text-sm text-white/90 mt-2">
            {user?.jobTitle || 'Continue ta formation et progresse à ton rythme.'}
          </p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          icon="reviews"
          color="warning"
          label="Révisions du jour"
          value={dueTotal}
          to={dueTotal > 0 && dueReviews[0]?.module ? `/quiz/${dueReviews[0].module._id}` : null}
          hint={dueTotal === 0 ? 'Tout est à jour' : 'À réviser maintenant'}
        />
        <StatCard
          icon="library"
          color="info"
          label="Bibliothèque"
          value="→"
          to="/library"
          hint="Explorer les formations"
        />
        <StatCard
          icon="insights"
          color="success"
          label="Mes insights IA"
          value="→"
          to="/insights"
          hint="Recommandations + lacunes"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Profile */}
        <div className="card p-6 lg:col-span-1">
          <h2 className="text-base font-semibold text-ink-800 mb-4">Mon profil</h2>
          <dl className="space-y-3 text-sm">
            <Field label="Nom" value={`${user?.firstName} ${user?.lastName}`} />
            <Field label="Email" value={user?.email} />
            <Field label="Poste" value={user?.jobTitle || '—'} />
            <Field label="Département" value={user?.department || '—'} />
            <Field
              label="Dernière connexion"
              value={
                user?.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString('fr-FR')
                  : '—'
              }
            />
          </dl>
        </div>

        {/* Reviews */}
        <div className="card p-6 lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-ink-800">Révisions du jour</h2>
            {dueTotal > 0 && (
              <span className="badge-warning">
                {dueTotal} module{dueTotal > 1 ? 's' : ''}
              </span>
            )}
          </div>
          {dueTotal === 0 ? (
            <div className="text-center py-6">
              <div className="w-12 h-12 rounded-full bg-success-50 text-success-500 flex items-center justify-center mx-auto mb-2">
                <Icon name="reviews" size={20} />
              </div>
              <p className="text-sm text-ink-500">
                Aucune révision à faire aujourd'hui.
              </p>
              <p className="text-xs text-ink-400 mt-1">
                Termine un quiz pour planifier ta prochaine révision SM-2.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {dueReviews.slice(0, 4).map((r) => (
                <li key={r._id}>
                  <Link
                    to={r.module ? `/quiz/${r.module._id}` : '#'}
                    className="flex items-center justify-between p-3 rounded-md hover:bg-ink-50 transition group"
                  >
                    <span className="text-sm font-medium text-ink-700 group-hover:text-brand-600">
                      {r.module?.title || 'Module'}
                    </span>
                    <span className="text-xs text-ink-400">
                      intervalle {r.interval}j
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recommendations */}
        <div className="lg:col-span-1">
          <RecommendationsCard />
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div className="flex justify-between items-baseline gap-3 border-b border-ink-100 pb-2 last:border-0 last:pb-0">
      <dt className="text-xs uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="text-sm font-medium text-ink-800 text-right truncate">
        {value}
      </dd>
    </div>
  );
}

const STAT_BG = {
  brand: 'bg-brand-100 text-brand-600',
  success: 'bg-success-100 text-success-500',
  warning: 'bg-warning-100 text-warning-500',
  info: 'bg-info-100 text-info-500',
  danger: 'bg-danger-100 text-danger-500',
};

function StatCard({ icon, color = 'brand', label, value, hint, to }) {
  const Wrapper = to ? Link : 'div';
  const wrapperProps = to ? { to } : {};
  return (
    <Wrapper
      {...wrapperProps}
      className={[
        'card p-5 flex items-center gap-4',
        to ? 'card-hover hover:-translate-y-0.5 transition' : '',
      ].join(' ')}
    >
      <div
        className={`w-12 h-12 rounded-lg flex items-center justify-center ${STAT_BG[color]}`}
      >
        <Icon name={icon} size={22} />
      </div>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-ink-400 truncate">
          {label}
        </p>
        <p className="text-2xl font-bold text-ink-800 leading-tight">{value}</p>
        {hint && <p className="text-xs text-ink-500 truncate">{hint}</p>}
      </div>
    </Wrapper>
  );
}
