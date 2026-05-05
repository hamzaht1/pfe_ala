import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';

import api from '../lib/api.js';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import {
  createModule,
  deleteModule,
  fetchCourseBySlug,
  selectCurrentCourse,
  updateCourse,
  updateModule,
} from '../features/courses/coursesSlice.js';
import { generateQuiz, selectGenStatus } from '../features/quiz/quizSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const DOMAINES = ['hydraulique', 'electrique', 'pneumatique', 'mecanique', 'automatisme', 'securite'];
const NIVEAUX = ['debutant', 'intermediaire', 'avance', 'expert'];

export default function AdminCourseEdit() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [bootstrapped, setBootstrapped] = useState(false);
  const course = useSelector(selectCurrentCourse);
  const [availableContents, setAvailableContents] = useState([]);
  usePageTitle(course?.title || 'Édition cours');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/courses', {
          params: { limit: 50, publishedOnly: false },
        });
        const c = data.items.find((x) => x._id === id);
        if (c) {
          await dispatch(fetchCourseBySlug(c.slug)).unwrap();
          setBootstrapped(true);
        }
      } catch {
        setBootstrapped(true);
      }
    })();
  }, [dispatch, id]);

  useEffect(() => {
    (async () => {
      const { data } = await api.get('/content', { params: { limit: 100 } });
      setAvailableContents(data.items);
    })();
  }, []);

  if (!bootstrapped) {
    return <p className="text-ink-500">Chargement…</p>;
  }
  if (!course) {
    return <p className="text-danger-600">Formation introuvable</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Admin', to: '/admin' },
            { label: 'Formations', to: '/admin/courses' },
            { label: course.title },
          ]}
        />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink-800">{course.title}</h1>
            <p className="text-sm text-ink-500 mt-1">Édition de la formation.</p>
          </div>
          <Link
            to={`/library/${course.slug}`}
            className="btn-secondary shrink-0"
          >
            Aperçu apprenant
          </Link>
        </div>
      </div>

      <CourseMetaForm course={course} />

      <div className="card p-6">
        <h2 className="text-base font-semibold text-ink-800 mb-4">
          Modules ({course.modules?.length || 0})
        </h2>
        <ModulesList course={course} availableContents={availableContents} />
        <NewModuleForm courseId={course._id} availableContents={availableContents} />
      </div>
    </div>
  );
}

function CourseMetaForm({ course }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({
    title: course.title,
    description: course.description || '',
    domaine: course.domaine,
    niveau: course.niveau,
    equipement: course.equipement || '',
    isPublished: course.isPublished,
  });
  const [saving, setSaving] = useState(false);

  const update = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  const save = async () => {
    setSaving(true);
    try {
      await dispatch(updateCourse({ id: course._id, body: form })).unwrap();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card p-6 space-y-4">
      <div>
        <label className="label">Titre</label>
        <input
          type="text"
          value={form.title}
          onChange={update('title')}
          className="input"
        />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea
          value={form.description}
          onChange={update('description')}
          rows={3}
          className="input"
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Domaine</label>
          <select value={form.domaine} onChange={update('domaine')} className="input">
            {DOMAINES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Niveau</label>
          <select value={form.niveau} onChange={update('niveau')} className="input">
            {NIVEAUX.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Équipement</label>
          <input
            type="text"
            value={form.equipement}
            onChange={update('equipement')}
            placeholder="Optionnel"
            className="input"
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input
          type="checkbox"
          checked={form.isPublished}
          onChange={update('isPublished')}
          className="rounded border-ink-300 text-brand-500 focus:ring-brand-500"
        />
        Publié
      </label>
      <button onClick={save} disabled={saving} className="btn-primary">
        {saving ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </div>
  );
}

function ModulesList({ course, availableContents }) {
  const dispatch = useDispatch();

  if (!course.modules || course.modules.length === 0) {
    return (
      <p className="text-sm text-ink-500 italic mb-4">
        Aucun module. Ajoutez-en ci-dessous.
      </p>
    );
  }

  return (
    <ul className="space-y-3 mb-6">
      {course.modules.map((mod, idx) => (
        <ModuleEditBlock
          key={mod._id}
          module={mod}
          index={idx}
          availableContents={availableContents}
          onDelete={() => {
            if (window.confirm(`Supprimer "${mod.title}" ?`)) {
              dispatch(deleteModule(mod._id));
              setTimeout(() => dispatch(fetchCourseBySlug(course.slug)), 200);
            }
          }}
        />
      ))}
    </ul>
  );
}

function ModuleEditBlock({ module, index, availableContents, onDelete }) {
  const dispatch = useDispatch();
  const genStatus = useSelector(selectGenStatus);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    title: module.title,
    description: module.description || '',
    items: (module.items || []).map((i) => (typeof i === 'object' ? i._id : i)),
    isPublished: module.isPublished,
  });

  const toggleItem = (id) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.includes(id)
        ? prev.items.filter((x) => x !== id)
        : [...prev.items, id],
    }));
  };

  const save = async () => {
    await dispatch(updateModule({ id: module._id, body: form })).unwrap();
    setEditing(false);
  };

  return (
    <li className="border border-ink-200 rounded-md p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-400">
            Module {index + 1}
          </div>
          <p className="font-medium text-ink-800">{module.title}</p>
          {module.description && (
            <p className="text-xs text-ink-500 mt-1">{module.description}</p>
          )}
          <p className="text-xs text-ink-400 mt-1">
            {module.items?.length || 0} contenus
            {!module.isPublished ? ' · Brouillon' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => dispatch(generateQuiz({ moduleId: module._id }))}
            disabled={genStatus === 'loading'}
            className="text-xs text-success-600 hover:underline disabled:opacity-50"
          >
            {genStatus === 'loading' ? 'Génération…' : 'Générer quiz'}
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="text-xs text-brand-600 hover:underline"
          >
            {editing ? 'Fermer' : 'Éditer'}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="text-xs text-danger-600 hover:underline"
          >
            Supprimer
          </button>
        </div>
      </div>

      {editing && (
        <div className="mt-3 space-y-3">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            className="input"
            placeholder="Description"
          />
          <ContentPicker
            items={availableContents}
            selected={form.items}
            onToggle={toggleItem}
          />
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              className="rounded border-ink-300 text-brand-500 focus:ring-brand-500"
            />
            Publié
          </label>
          <button onClick={save} className="btn-primary">
            Enregistrer
          </button>
        </div>
      )}
    </li>
  );
}

function NewModuleForm({ courseId, availableContents }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({
    title: '',
    description: '',
    items: [],
    isPublished: true,
  });
  const [saving, setSaving] = useState(false);

  const toggleItem = (id) =>
    setForm((prev) => ({
      ...prev,
      items: prev.items.includes(id)
        ? prev.items.filter((x) => x !== id)
        : [...prev.items, id],
    }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await dispatch(createModule({ courseId, body: form })).unwrap();
      setForm({ title: '', description: '', items: [], isPublished: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="border-t border-ink-100 pt-5 space-y-3"
    >
      <p className="text-sm font-medium text-ink-700">Nouveau module</p>
      <input
        type="text"
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        required
        placeholder="Titre du module"
        className="input"
      />
      <textarea
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        rows={2}
        placeholder="Description (optionnelle)"
        className="input"
      />
      <ContentPicker
        items={availableContents}
        selected={form.items}
        onToggle={toggleItem}
      />
      <button type="submit" disabled={saving} className="btn-primary">
        {saving ? 'Ajout…' : '+ Ajouter le module'}
      </button>
    </form>
  );
}

function ContentPicker({ items, selected, onToggle }) {
  if (!items || items.length === 0) {
    return (
      <p className="text-xs text-ink-400 italic">
        Aucun contenu disponible. Uploade des fichiers via /admin d'abord.
      </p>
    );
  }
  return (
    <div>
      <p className="text-xs font-medium text-ink-600 mb-1">
        Contenus ({selected.length} sélectionnés)
      </p>
      <div className="max-h-48 overflow-y-auto border border-ink-200 rounded-md divide-y divide-ink-100">
        {items.map((c) => (
          <label
            key={c._id}
            className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-ink-50 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={selected.includes(c._id)}
              onChange={() => onToggle(c._id)}
              className="rounded border-ink-300 text-brand-500 focus:ring-brand-500"
            />
            <span className="badge-neutral">{c.type}</span>
            <span className="truncate">{c.title}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
