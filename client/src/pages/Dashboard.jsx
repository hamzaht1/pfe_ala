import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import NotificationBell from '../components/NotificationBell.jsx';
import RecommendationsCard from '../components/RecommendationsCard.jsx';
import { logoutUser, selectUser } from '../features/auth/authSlice.js';
import {
  fetchDueReviews,
  selectDueReviews,
  selectDueTotal,
} from '../features/reviews/reviewsSlice.js';

const ROLE_LABEL = {
  admin: 'Administrateur',
  manager: 'Manager',
  apprenant: 'Apprenant',
};

const ROLE_COLOR = {
  admin: 'bg-purple-100 text-purple-700',
  manager: 'bg-blue-100 text-blue-700',
  apprenant: 'bg-green-100 text-green-700',
};

export default function Dashboard() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const dueReviews = useSelector(selectDueReviews);
  const dueTotal = useSelector(selectDueTotal);

  useEffect(() => {
    dispatch(fetchDueReviews());
  }, [dispatch]);

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">
              Bienvenue, {user?.firstName}
            </h1>
            <p className="text-sm text-slate-500">{user?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              onClick={() => dispatch(logoutUser())}
              className="text-sm text-slate-600 hover:text-red-600 border border-slate-300 hover:border-red-300 rounded-lg px-4 py-2 transition"
            >
              Déconnexion
            </button>
          </div>
        </div>

        {/* Carte profil */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <h2 className="text-lg font-semibold">Profil</h2>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                ROLE_COLOR[user?.role] || 'bg-slate-100 text-slate-700'
              }`}
            >
              {ROLE_LABEL[user?.role] || user?.role}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-slate-500">Nom complet</dt>
              <dd className="font-medium">
                {user?.firstName} {user?.lastName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Poste</dt>
              <dd className="font-medium">{user?.jobTitle || '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Département</dt>
              <dd className="font-medium">{user?.department || '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Dernière connexion</dt>
              <dd className="font-medium">
                {user?.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString('fr-FR')
                  : '—'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/library"
            className="bg-white rounded-xl shadow-sm hover:shadow-md transition p-5 block border border-brand-200"
          >
            <p className="font-semibold text-brand-700">Bibliothèque</p>
            <p className="text-sm text-slate-500">Parcourir les formations</p>
            <p className="text-xs text-brand-500 mt-3">Accéder →</p>
          </Link>
          <div className="bg-white rounded-xl shadow-sm p-5 border border-amber-200">
            <p className="font-semibold text-amber-700">Révisions du jour</p>
            {dueTotal === 0 ? (
              <p className="text-sm text-slate-500 mt-1">
                Aucune révision à faire. Complétez un quiz pour démarrer la
                planification SM-2.
              </p>
            ) : (
              <div className="mt-2">
                <p className="text-sm text-slate-600 mb-2">
                  {dueTotal} module{dueTotal > 1 ? 's' : ''} à réviser
                </p>
                <ul className="space-y-1">
                  {dueReviews.slice(0, 3).map((r) => (
                    <li key={r._id} className="text-sm">
                      <Link
                        to={r.module ? `/quiz/${r.module._id}` : '#'}
                        className="text-brand-600 hover:underline"
                      >
                        {r.module?.title || 'Module'}
                      </Link>
                      <span className="text-xs text-slate-400 ml-2">
                        intervalle {r.interval}j
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <RecommendationsCard />
        </div>

        {/* Liens admin */}
        {user?.role === 'admin' && (
          <div className="mt-6 bg-purple-50 border border-purple-200 rounded-lg p-4">
            <p className="text-sm font-medium text-purple-800 mb-2">
              Actions administrateur
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/admin"
                className="inline-block bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium py-1.5 px-4 rounded-lg transition"
              >
                Gérer les contenus
              </Link>
              <Link
                to="/admin/courses"
                className="inline-block bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium py-1.5 px-4 rounded-lg transition"
              >
                Gérer les formations
              </Link>
              <Link
                to="/admin/analytics"
                className="inline-block bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium py-1.5 px-4 rounded-lg transition"
              >
                Analytics
              </Link>
              <Link
                to="/admin/llm"
                className="inline-block bg-white border border-purple-300 text-purple-700 hover:bg-purple-100 text-sm font-medium py-1.5 px-4 rounded-lg transition"
              >
                Tester le LLM
              </Link>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-4 text-xs text-slate-400">
          <Link to="/insights" className="hover:underline text-brand-600">
            → Voir tous mes insights IA
          </Link>
          <Link to="/health" className="hover:underline">
            → Vérifier la santé des services
          </Link>
        </div>
      </div>
    </div>
  );
}

