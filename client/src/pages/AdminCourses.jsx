import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';

import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import {
  createCourse,
  deleteCourse,
  fetchCourses,
  selectCourses,
  selectCoursesError,
} from '../features/courses/coursesSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const DOMAINES = [
  'hydraulique',
  'electrique',
  'pneumatique',
  'mecanique',
  'automatisme',
  'securite',
];
const NIVEAUX = ['debutant', 'intermediaire', 'avance', 'expert'];

const DOMAINE_TONE = {
  hydraulique: 'badge-info',
  electrique: 'badge-warning',
  pneumatique: 'badge-brand',
  mecanique: 'badge-neutral',
  automatisme: 'badge-success',
  securite: 'badge-danger',
};

export default function AdminCourses() {
  usePageTitle('Gestion des formations');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const courses = useSelector(selectCourses);
  const error = useSelector(selectCoursesError);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    domaine: DOMAINES[0],
    niveau: NIVEAUX[0],
    equipement: '',
    isPublished: false,
  });

  useEffect(() => {
    dispatch(fetchCourses({ limit: 50, publishedOnly: false }));
  }, [dispatch]);

  const update = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  const submit = (e) => {
    e.preventDefault();
    dispatch(createCourse(form))
      .unwrap()
      .then((course) => {
        setShowForm(false);
        setForm({ ...form, title: '', description: '', equipement: '' });
        navigate(`/admin/courses/${course._id}`);
      })
      .catch(() => {});
  };

  const onDelete = (id, title) => {
    if (!window.confirm(`Supprimer "${title}" et tous ses modules ?`)) return;
    dispatch(deleteCourse(id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Tableau de bord', to: '/dashboard' },
              { label: 'Admin', to: '/admin' },
              { label: 'Formations' },
            ]}
          />
          <h1 className="text-2xl font-bold text-ink-800">Gestion des formations</h1>
          <p className="text-sm text-ink-500 mt-1">
            Créer, publier et organiser les cours.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className={showForm ? 'btn-secondary shrink-0' : 'btn-primary shrink-0'}
        >
          {showForm ? 'Annuler' : '+ Nouvelle formation'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card p-6 space-y-4">
          <div>
            <label className="label">Titre</label>
            <input
              type="text"
              value={form.title}
              onChange={update('title')}
              required
              maxLength={200}
              className="input"
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              value={form.description}
              onChange={update('description')}
              maxLength={2000}
              rows={3}
              className="input"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="label">Domaine</label>
              <select
                value={form.domaine}
                onChange={update('domaine')}
                className="input"
              >
                {DOMAINES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Niveau</label>
              <select
                value={form.niveau}
                onChange={update('niveau')}
                className="input"
              >
                {NIVEAUX.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Équipement</label>
            <input
              type="text"
              value={form.equipement}
              onChange={update('equipement')}
              maxLength={200}
              placeholder="Ex : Pompe centrifuge KSB"
              className="input"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={update('isPublished')}
              className="rounded border-ink-300 text-brand-500 focus:ring-brand-500"
            />
            Publier immédiatement
          </label>

          {error && (
            <div className="bg-danger-50 border border-danger-100 text-danger-700 text-sm rounded-md p-3">
              {error.message || 'Erreur'}
            </div>
          )}

          <button type="submit" className="btn-primary">
            Créer
          </button>
        </form>
      )}

      <div className="card">
        {courses.length === 0 ? (
          <p className="text-sm text-ink-500 p-6">Aucune formation.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {courses.map((c) => (
              <li
                key={c._id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-ink-50 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-ink-800 truncate">{c.title}</p>
                    <span className={DOMAINE_TONE[c.domaine] || 'badge-neutral'}>
                      {c.domaine}
                    </span>
                    <span className="badge-neutral">{c.niveau}</span>
                    {c.isPublished ? (
                      <span className="badge-success">Publié</span>
                    ) : (
                      <span className="badge-warning">Brouillon</span>
                    )}
                  </div>
                  <p className="text-xs text-ink-400 mt-1">
                    {c.modules?.length || 0} module
                    {(c.modules?.length || 0) > 1 ? 's' : ''} ·{' '}
                    {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Link
                    to={`/admin/courses/${c._id}`}
                    className="text-xs text-brand-600 hover:underline font-medium"
                  >
                    Éditer
                  </Link>
                  {c.slug && (
                    <Link
                      to={`/library/${c.slug}`}
                      className="text-xs text-ink-600 hover:text-brand-600"
                    >
                      Aperçu
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(c._id, c.title)}
                    className="text-xs text-danger-600 hover:underline"
                  >
                    Supprimer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
