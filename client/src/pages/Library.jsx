import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorBanner from '../components/ui/ErrorBanner.jsx';
import LoadingSkeleton from '../components/ui/LoadingSkeleton.jsx';
import {
  fetchCourses,
  selectCourses,
  selectCoursesError,
  selectCoursesListStatus,
} from '../features/courses/coursesSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const DOMAINES = [
  { value: '', label: 'Tous domaines' },
  { value: 'hydraulique', label: 'Hydraulique' },
  { value: 'electrique', label: 'Électrique' },
  { value: 'pneumatique', label: 'Pneumatique' },
  { value: 'mecanique', label: 'Mécanique' },
  { value: 'automatisme', label: 'Automatisme' },
  { value: 'securite', label: 'Sécurité' },
];

const NIVEAUX = [
  { value: '', label: 'Tous niveaux' },
  { value: 'debutant', label: 'Débutant' },
  { value: 'intermediaire', label: 'Intermédiaire' },
  { value: 'avance', label: 'Avancé' },
  { value: 'expert', label: 'Expert' },
];

export default function Library() {
  usePageTitle('Bibliothèque');
  const dispatch = useDispatch();
  const courses = useSelector(selectCourses);
  const status = useSelector(selectCoursesListStatus);
  const error = useSelector(selectCoursesError);

  const [filters, setFilters] = useState({ q: '', domaine: '', niveau: '' });

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = { limit: 24 };
      if (filters.q) params.q = filters.q;
      if (filters.domaine) params.domaine = filters.domaine;
      if (filters.niveau) params.niveau = filters.niveau;
      dispatch(fetchCourses(params));
    }, 250); // debounce pour la recherche texte
    return () => clearTimeout(timer);
  }, [dispatch, filters]);

  const update = (k) => (e) =>
    setFilters((prev) => ({ ...prev, [k]: e.target.value }));

  const hasFilters = filters.q || filters.domaine || filters.niveau;

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Bibliothèque' },
          ]}
        />
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">Bibliothèque</h1>
            <p className="text-sm text-slate-500">
              Formations disponibles pour les techniciens
            </p>
          </div>
          <Link to="/dashboard" className="text-sm text-slate-600 hover:underline">
            &larr; Retour dashboard
          </Link>
        </div>

        {/* Filtres */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Rechercher…"
            value={filters.q}
            onChange={update('q')}
            aria-label="Rechercher un cours"
            className="border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <select
            value={filters.domaine}
            onChange={update('domaine')}
            aria-label="Filtrer par domaine"
            className="border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {DOMAINES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          <select
            value={filters.niveau}
            onChange={update('niveau')}
            aria-label="Filtrer par niveau"
            className="border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {NIVEAUX.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </select>
        </div>

        {status === 'error' && (
          <ErrorBanner
            message={error?.message}
            onRetry={() => dispatch(fetchCourses({ limit: 24 }))}
            className="mb-6"
          />
        )}

        {status === 'loading' && <LoadingSkeleton variant="card" count={6} />}

        {status === 'ok' && courses.length === 0 && (
          <EmptyState
            icon="🔍"
            title={
              hasFilters
                ? 'Aucune formation ne correspond à ces filtres'
                : 'Aucune formation publiée pour le moment'
            }
            description={
              hasFilters
                ? 'Essaie de retirer un filtre ou modifier ta recherche.'
                : 'Les administrateurs publieront bientôt du contenu.'
            }
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={() => setFilters({ q: '', domaine: '', niveau: '' })}
                  className="text-sm bg-brand-600 hover:bg-brand-700 text-white font-medium py-2 px-4 rounded-lg"
                >
                  Réinitialiser les filtres
                </button>
              ) : null
            }
          />
        )}

        {status === 'ok' && courses.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.map((c) => (
              <CourseCard key={c._id} course={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CourseCard({ course }) {
  return (
    <Link
      to={`/library/${course.slug}`}
      className="bg-white rounded-xl shadow-sm hover:shadow-md transition p-5 flex flex-col gap-2 border border-transparent hover:border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
    >
      <div className="flex items-center gap-2">
        <Tag color="blue">{course.domaine}</Tag>
        <Tag color="purple">{course.niveau}</Tag>
      </div>
      <h3 className="font-semibold text-slate-800 line-clamp-2">
        {course.title}
      </h3>
      <p className="text-xs text-slate-500 line-clamp-3">
        {course.description || 'Pas de description'}
      </p>
      {course.equipement && (
        <p className="text-xs text-slate-400">Équipement : {course.equipement}</p>
      )}
      {course.estimatedDurationMin && (
        <p className="text-xs text-slate-400">
          Durée estimée : {course.estimatedDurationMin} min
        </p>
      )}
    </Link>
  );
}

function Tag({ children, color }) {
  const colors = {
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${colors[color]}`}>
      {children}
    </span>
  );
}
