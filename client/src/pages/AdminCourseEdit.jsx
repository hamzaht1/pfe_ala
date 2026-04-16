import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';

import api from '../lib/api.js';
import {
  createModule,
  deleteModule,
  fetchCourseBySlug,
  selectCurrentCourse,
  updateCourse,
  updateModule,
} from '../features/courses/coursesSlice.js';
import { generateQuiz, selectGenCount, selectGenStatus } from '../features/quiz/quizSlice.js';

const DOMAINES = ['hydraulique', 'electrique', 'pneumatique', 'mecanique', 'automatisme', 'securite'];
const NIVEAUX = ['debutant', 'intermediaire', 'avance', 'expert'];

export default function AdminCourseEdit() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [bootstrapped, setBootstrapped] = useState(false);
  const course = useSelector(selectCurrentCourse);
  const [availableContents, setAvailableContents] = useState([]);

  // Récupère le course via GET /courses/:id directement (slug si publié, sinon id)
  // On charge d'abord sa slug via list
  useEffect(() => {
    (async () => {
      try {
        // Admin : list inclut published + drafts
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

  // Charge la liste des ContentItems (pour attachment à un module)
  useEffect(() => {
    (async () => {
      const { data } = await api.get('/content', { params: { limit: 100 } });
      setAvailableContents(data.items);
    })();
  }, []);

  if (!bootstrapped) {
    return <div className="p-6 text-slate-500">Chargement…</div>;
  }
  if (!course) {
    return <div className="p-6 text-red-600">Formation introuvable</div>;
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">{course.title}</h1>
            <p className="text-sm text-slate-500">Édition de la formation</p>
          </div>
          <Link to="/admin/courses" className="text-sm text-slate-600 hover:underline">
            &larr; Retour à la liste
          </Link>
        </div>

        <CourseMetaForm course={course} />

        <div className="bg-white rounded-xl shadow-sm p-6 mt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">
              Modules ({course.modules?.length || 0})
            </h2>
          </div>
          <ModulesList
            course={course}
            availableContents={availableContents}
          />
          <NewModuleForm courseId={course._id} availableContents={availableContents} />
        </div>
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
    <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Titre</label>
        <input
          type="text"
          value={form.title}
          onChange={update('title')}
          className="w-full border border-slate-300 rounded-lg px-3 py-2"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
        <textarea
          value={form.description}
          onChange={update('description')}
          rows={3}
          className="w-full border border-slate-300 rounded-lg px-3 py-2"
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={form.domaine}
          onChange={update('domaine')}
          className="border border-slate-300 rounded-lg px-3 py-2"
        >
          {DOMAINES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={form.niveau}
          onChange={update('niveau')}
          className="border border-slate-300 rounded-lg px-3 py-2"
        >
          {NIVEAUX.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={form.equipement}
          onChange={update('equipement')}
          placeholder="Équipement"
          className="border border-slate-300 rounded-lg px-3 py-2"
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={form.isPublished}
          onChange={update('isPublished')}
        />
        Publié
      </label>
      <button
        onClick={save}
        disabled={saving}
        className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-sm font-medium py-2 px-4 rounded-lg"
      >
        {saving ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </div>
  );
}

function ModulesList({ course, availableContents }) {
  const dispatch = useDispatch();

  if (!course.modules || course.modules.length === 0) {
    return (
      <p className="text-sm text-slate-500 italic mb-4">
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
              // Refetch pour que le count du course se mette à jour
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
  const genCount = useSelector(selectGenCount);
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
    <li className="border border-slate-200 rounded-lg p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-400">Module {index + 1}</div>
          <p className="font-medium text-slate-800">{module.title}</p>
          {module.description && (
            <p className="text-xs text-slate-500 mt-1">{module.description}</p>
          )}
          <p className="text-xs text-slate-400 mt-1">
            {module.items?.length || 0} contenus
            {!module.isPublished ? ' · Brouillon' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => dispatch(generateQuiz({ moduleId: module._id }))}
            disabled={genStatus === 'loading'}
            className="text-xs text-emerald-600 hover:underline disabled:opacity-50"
          >
            {genStatus === 'loading' ? 'Génération…' : 'Générer quiz'}
          </button>
          <button
            onClick={() => setEditing((v) => !v)}
            className="text-xs text-brand-600 hover:underline"
          >
            {editing ? 'Fermer' : 'Éditer'}
          </button>
          <button
            onClick={onDelete}
            className="text-xs text-red-600 hover:underline"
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
            className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
            placeholder="Description"
          />
          <ContentPicker
            items={availableContents}
            selected={form.items}
            onToggle={toggleItem}
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
            />
            Publié
          </label>
          <button
            onClick={save}
            className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium py-1.5 px-4 rounded"
          >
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
      // Rafraîchit le course pour voir le nouveau module
      setForm({ title: '', description: '', items: [], isPublished: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="border-t border-slate-200 pt-4 space-y-3"
    >
      <p className="text-sm font-medium text-slate-700">Nouveau module</p>
      <input
        type="text"
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        required
        placeholder="Titre du module"
        className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
      />
      <textarea
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        rows={2}
        placeholder="Description (optionnelle)"
        className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
      />
      <ContentPicker
        items={availableContents}
        selected={form.items}
        onToggle={toggleItem}
      />
      <button
        type="submit"
        disabled={saving}
        className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-sm font-medium py-1.5 px-4 rounded"
      >
        {saving ? 'Ajout…' : '+ Ajouter le module'}
      </button>
    </form>
  );
}

function ContentPicker({ items, selected, onToggle }) {
  if (!items || items.length === 0) {
    return (
      <p className="text-xs text-slate-400 italic">
        Aucun contenu disponible. Uploade des fichiers via /admin d'abord.
      </p>
    );
  }
  return (
    <div>
      <p className="text-xs font-medium text-slate-600 mb-1">
        Contenus ({selected.length} sélectionnés)
      </p>
      <div className="max-h-48 overflow-y-auto border border-slate-200 rounded divide-y divide-slate-100">
        {items.map((c) => (
          <label
            key={c._id}
            className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={selected.includes(c._id)}
              onChange={() => onToggle(c._id)}
            />
            <span className="text-xs bg-slate-100 text-slate-700 px-1.5 rounded">
              {c.type}
            </span>
            <span className="truncate">{c.title}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
