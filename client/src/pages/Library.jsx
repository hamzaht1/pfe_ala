import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';

import Icon from '../components/layout/Icon.jsx';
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

const DOMAINE_TONE = {
  hydraulique: 'badge-info',
  electrique: 'badge-warning',
  pneumatique: 'badge-brand',
  mecanique: 'badge-neutral',
  automatisme: 'badge-success',
  securite: 'badge-danger',
};

export default function Library() {
  usePageTitle('Bibliothèque');
  const dispatch = useDispatch();
  const courses = useSelector(selectCourses);
  const status = useSelector(selectCoursesListStatus);
  const error = useSelector(selectCoursesError);

  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    domaine: '',
    niveau: '',
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = { limit: 24 };
      if (filters.q) params.q = filters.q;
      if (filters.domaine) params.domaine = filters.domaine;
      if (filters.niveau) params.niveau = filters.niveau;
      dispatch(fetchCourses(params));
    }, 250);
    return () => clearTimeout(timer);
  }, [dispatch, filters]);

  const update = (k) => (e) =>
    setFilters((prev) => ({ ...prev, [k]: e.target.value }));

  const hasFilters = filters.q || filters.domaine || filters.niveau;

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Bibliothèque' },
          ]}
        />
        <h1 className="text-2xl font-bold text-ink-800">Bibliothèque</h1>
        <p className="text-sm text-ink-500 mt-1">
          Toutes les formations disponibles pour les techniciens.
        </p>
      </div>

      {/* Filtres */}
      <div className="card p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
            <Icon name="search" size={18} />
          </span>
          <input
            type="search"
            placeholder="Rechercher un cours, un équipement…"
            value={filters.q}
            onChange={update('q')}
            aria-label="Rechercher un cours"
            className="input pl-10"
          />
        </div>
        <select
          value={filters.domaine}
          onChange={update('domaine')}
          aria-label="Filtrer par domaine"
          className="input md:col-span-3"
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
          className="input md:col-span-3"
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
                className="btn-primary"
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
  );
}

function CourseCard({ course }) {
  return (
    <Link
      to={`/library/${course.slug}`}
      className="card card-hover p-5 flex flex-col gap-3 group focus:outline-none focus:ring-2 focus:ring-brand-500"
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className={DOMAINE_TONE[course.domaine] || 'badge-neutral'}>
          {course.domaine}
        </span>
        <span className="badge-neutral">{course.niveau}</span>
      </div>
      <h3 className="font-semibold text-ink-800 group-hover:text-brand-600 line-clamp-2 leading-snug">
        {course.title}
      </h3>
      <p className="text-sm text-ink-500 line-clamp-3 flex-1">
        {course.description || 'Pas de description.'}
      </p>
      <div className="flex items-center justify-between text-xs text-ink-400 pt-3 border-t border-ink-100">
        <span className="truncate">
          {course.equipement || 'Équipement non précisé'}
        </span>
        {course.estimatedDurationMin && (
          <span className="shrink-0 ml-2">{course.estimatedDurationMin} min</span>
        )}
      </div>
    </Link>
  );
}
