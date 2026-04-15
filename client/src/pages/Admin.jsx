import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import Dropzone from '../components/Dropzone.jsx';
import {
  deleteContent,
  fetchContents,
  resetUpload,
  selectContentError,
  selectContents,
  selectLastUploaded,
  selectUploadProgress,
  selectUploadStatus,
  uploadContent,
} from '../features/content/contentSlice.js';

const TYPE_LABEL = {
  pdf: 'PDF',
  video: 'Vidéo',
  html: 'HTML',
  quiz: 'Quiz',
};

const TYPE_COLOR = {
  pdf: 'bg-rose-100 text-rose-700',
  video: 'bg-indigo-100 text-indigo-700',
  html: 'bg-amber-100 text-amber-700',
  quiz: 'bg-emerald-100 text-emerald-700',
};

export default function Admin() {
  const dispatch = useDispatch();
  const items = useSelector(selectContents);
  const uploadStatus = useSelector(selectUploadStatus);
  const uploadProgress = useSelector(selectUploadProgress);
  const lastUploaded = useSelector(selectLastUploaded);
  const error = useSelector(selectContentError);

  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    dispatch(fetchContents({ limit: 20 }));
  }, [dispatch]);

  const isUploading = uploadStatus === 'uploading';

  const onSubmit = (e) => {
    e.preventDefault();
    setLocalError(null);
    if (!file) {
      setLocalError('Sélectionner un fichier');
      return;
    }
    if (!title.trim()) {
      setLocalError('Titre requis');
      return;
    }
    dispatch(uploadContent({ file, title, description }))
      .unwrap()
      .then(() => {
        setFile(null);
        setTitle('');
        setDescription('');
      })
      .catch(() => {
        /* erreur déjà dans le slice */
      });
  };

  const onDelete = (id) => {
    if (!window.confirm('Supprimer ce contenu ? (Cloudinary + base)')) return;
    dispatch(deleteContent(id));
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">Administration</h1>
            <p className="text-sm text-slate-500">Upload de contenus · M4</p>
          </div>
          <Link to="/dashboard" className="text-sm text-slate-600 hover:underline">
            &larr; Retour dashboard
          </Link>
        </div>

        {/* === Upload === */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">Uploader un contenu</h2>

          <form onSubmit={onSubmit} className="space-y-4">
            <Dropzone
              onFile={(f) => {
                setFile(f);
                setLocalError(null);
                if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''));
              }}
              onError={(msg) => setLocalError(msg)}
              selectedFile={file}
              disabled={isUploading}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Titre
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={200}
                  disabled={isUploading}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={1000}
                  disabled={isUploading}
                  placeholder="Optionnelle"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50"
                />
              </div>
            </div>

            {(localError || (error && uploadStatus === 'error')) && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">
                {localError || error?.message || 'Erreur upload'}
              </div>
            )}

            {isUploading && (
              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span>Upload en cours…</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div
                    className="bg-brand-500 h-2 rounded-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadStatus === 'ok' && lastUploaded && (
              <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg p-3">
                <p className="font-medium">Upload réussi : {lastUploaded.title}</p>
                <a
                  href={lastUploaded.cloudinary?.secureUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs underline"
                >
                  Ouvrir sur Cloudinary
                </a>
                <button
                  type="button"
                  onClick={() => dispatch(resetUpload())}
                  className="ml-3 text-xs underline"
                >
                  Uploader un autre
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isUploading || !file}
              className="w-full md:w-auto bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-medium py-2 px-6 rounded-lg transition"
            >
              {isUploading ? `Upload ${uploadProgress}%` : 'Envoyer'}
            </button>
          </form>
        </div>

        {/* === Liste === */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold mb-4">
            Contenus existants ({items.length})
          </h2>

          {items.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun contenu uploadé.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {items.map((it) => (
                <li key={it._id} className="py-3 flex items-center justify-between">
                  <div className="min-w-0 flex-1 pr-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          TYPE_COLOR[it.type] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {TYPE_LABEL[it.type] || it.type}
                      </span>
                      <p className="font-medium text-slate-800 truncate">
                        {it.title}
                      </p>
                    </div>
                    {it.description && (
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {it.description}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 mt-0.5">
                      {new Date(it.createdAt).toLocaleString('fr-FR')}
                      {it.uploadedBy
                        ? ` · par ${it.uploadedBy.firstName} ${it.uploadedBy.lastName}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {it.cloudinary?.secureUrl && (
                      <a
                        href={it.cloudinary.secureUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-brand-600 hover:underline"
                      >
                        Voir
                      </a>
                    )}
                    <button
                      onClick={() => onDelete(it._id)}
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
