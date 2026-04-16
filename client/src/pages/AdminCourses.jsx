import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';

import {
  createCourse,
  deleteCourse,
  fetchCourses,
  selectCourses,
  selectCoursesError,
} from '../features/courses/coursesSlice.js';

const DOMAINES = [
  'hydraulique',
  'electrique',
  'pneumatique',
  'mecanique',
  'automatisme',
  'securite',
];
const NIVEAUX = ['debutant', 'intermediaire', 'avance', 'expert'];

export default function AdminCourses() {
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
    // Les admins voient tout (publié ou non)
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
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">Gestion des cours</h1>
            <p className="text-sm text-slate-500">
              Créer, publier et organiser les formations
            </p>
          </div>
          <Link to="/dashboard" className="text-sm text-slate-600 hover:underline">
            &larr; Retour dashboard
          </Link>
        </div>

        <div className="mb-4">
          <button
            onClick={() => setShowForm((v) => !v)}
            className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium py-2 px-4 rounded-lg"
          >
            {showForm ? 'Annuler' : '+ Nouvelle formation'}
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={submit}
            className="bg-white rounded-xl shadow-sm p-6 mb-6 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Titre
              </label>
              <input
                type="text"
                value={form.title}
                onChange={update('title')}
                required
                maxLength={200}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                value={form.description}
                onChange={update('description')}
                maxLength={2000}
                rows={3}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Domaine
                </label>
                <select
                  value={form.domaine}
                  onChange={update('domaine')}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                >
                  {DOMAINES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Niveau
                </label>
                <select
                  value={form.niveau}
                  onChange={update('niveau')}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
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
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Équipement
              </label>
              <input
                type="text"
                value={form.equipement}
                onChange={update('equipement')}
                maxLength={200}
                placeholder="Ex: Pompe centrifuge KSB"
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={update('isPublished')}
              />
              Publier immédiatement
            </label>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">
                {error.message || 'Erreur'}
              </div>
            )}

            <button
              type="submit"
              className="bg-brand-600 hover:bg-brand-700 text-white font-medium py-2 px-6 rounded-lg"
            >
              Créer
            </button>
          </form>
        )}

        {/* Liste */}
        <div className="bg-white rounded-xl shadow-sm">
          {courses.length === 0 ? (
            <p className="text-sm text-slate-500 p-6">Aucune formation.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {courses.map((c) => (
                <li key={c._id} className="p-4 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-slate-800 truncate">
                        {c.title}
                      </p>
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                        {c.domaine}
                      </span>
                      <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                        {c.niveau}
                      </span>
                      {c.isPublished ? (
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                          Publié
                        </span>
                      ) : (
                        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                          Brouillon
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {c.modules?.length || 0} modules ·{' '}
                      {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Link
                      to={`/admin/courses/${c._id}`}
                      className="text-xs text-brand-600 hover:underline"
                    >
                      Éditer
                    </Link>
                    {c.slug && (
                      <Link
                        to={`/library/${c.slug}`}
                        className="text-xs text-slate-600 hover:underline"
                      >
                        Aperçu
                      </Link>
                    )}
                    <button
                      onClick={() => onDelete(c._id, c.title)}
                      className="text-xs text-red-600 hover:underline"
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
    </div>
  );
}
