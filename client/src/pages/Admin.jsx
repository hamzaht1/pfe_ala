import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import Dropzone from '../components/Dropzone.jsx';
import {
  deleteContent,
  fetchContents,
  reprocessContent,
  resetUpload,
  selectContentError,
  selectContents,
  selectHasProcessing,
  selectLastUploaded,
  selectUploadProgress,
  selectUploadStatus,
  uploadContent,
} from '../features/content/contentSlice.js';

const TYPE_LABEL = { pdf: 'PDF', video: 'Vidéo', html: 'HTML', quiz: 'Quiz' };
const TYPE_COLOR = {
  pdf: 'bg-rose-100 text-rose-700',
  video: 'bg-indigo-100 text-indigo-700',
  html: 'bg-amber-100 text-amber-700',
  quiz: 'bg-emerald-100 text-emerald-700',
};

const STATUS_LABEL = {
  queued: 'En file',
  extracting: 'Extraction',
  tagging: 'Classification',
  embedding: 'Embeddings',
  done: 'Traité',
  failed: 'Échec',
  idle: 'Non traité',
};
const STATUS_COLOR = {
  queued: 'bg-slate-100 text-slate-600',
  extracting: 'bg-blue-100 text-blue-700 animate-pulse',
  tagging: 'bg-blue-100 text-blue-700 animate-pulse',
  embedding: 'bg-blue-100 text-blue-700 animate-pulse',
  done: 'bg-green-100 text-green-700',
  failed: 'bg-red-100 text-red-700',
  idle: 'bg-slate-100 text-slate-500',
};

export default function Admin() {
  const dispatch = useDispatch();
  const items = useSelector(selectContents);
  const uploadStatus = useSelector(selectUploadStatus);
  const uploadProgress = useSelector(selectUploadProgress);
  const lastUploaded = useSelector(selectLastUploaded);
  const error = useSelector(selectContentError);
  const hasProcessing = useSelector(selectHasProcessing);

  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    dispatch(fetchContents({ limit: 20 }));
  }, [dispatch]);

  // Polling auto tant qu'au moins un item est en cours
  useEffect(() => {
    if (!hasProcessing) return undefined;
    const id = setInterval(() => {
      dispatch(fetchContents({ limit: 20 }));
    }, 5000);
    return () => clearInterval(id);
  }, [hasProcessing, dispatch]);

  const isUploading = uploadStatus === 'uploading';

  const onSubmit = (e) => {
    e.preventDefault();
    setLocalError(null);
    if (!file) return setLocalError('Sélectionner un fichier');
    if (!title.trim()) return setLocalError('Titre requis');
    dispatch(uploadContent({ file, title, description }))
      .unwrap()
      .then(() => {
        setFile(null);
        setTitle('');
        setDescription('');
      })
      .catch(() => {});
  };

  const onDelete = (id) => {
    if (!window.confirm('Supprimer ce contenu ? (Cloudinary + base + chunks)')) return;
    dispatch(deleteContent(id));
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">Administration</h1>
            <p className="text-sm text-slate-500">
              Upload + pipeline auto-tagging · M6
            </p>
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
                {lastUploaded.type === 'pdf' && (
                  <p className="text-xs mt-1">
                    Pipeline auto-tagging en cours — résultat dans la liste
                    ci-dessous d'ici quelques secondes.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => dispatch(resetUpload())}
                  className="mt-2 text-xs underline"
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
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">
              Contenus ({items.length})
              {hasProcessing && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  · Polling auto (5s)
                </span>
              )}
            </h2>
            <button
              onClick={() => dispatch(fetchContents({ limit: 20 }))}
              className="text-xs text-slate-600 hover:text-brand-600"
            >
              Rafraîchir
            </button>
          </div>

          {items.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun contenu uploadé.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {items.map((it) => (
                <ContentRow
                  key={it._id}
                  item={it}
                  onDelete={() => onDelete(it._id)}
                  onReprocess={() => dispatch(reprocessContent(it._id))}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function ContentRow({ item, onDelete, onReprocess }) {
  const status = item.processing?.status || 'idle';
  const tStatus = item.transcript?.status || 'idle';
  const tags = item.aiTags;

  // Relance dispo pour PDF traités/échoués et pour les vidéos traitées/échouées
  const canReprocess =
    (item.type === 'pdf' && (status === 'failed' || status === 'done')) ||
    (item.type === 'video' && (tStatus === 'failed' || tStatus === 'done'));

  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                TYPE_COLOR[item.type] || 'bg-slate-100 text-slate-700'
              }`}
            >
              {TYPE_LABEL[item.type] || item.type}
            </span>
            <p className="font-medium text-slate-800 truncate">{item.title}</p>
            {item.type === 'pdf' && (
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  STATUS_COLOR[status] || STATUS_COLOR.idle
                }`}
              >
                {STATUS_LABEL[status] || status}
              </span>
            )}
            {item.type === 'video' && (
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  tStatus === 'done'
                    ? 'bg-green-100 text-green-700'
                    : tStatus === 'failed'
                      ? 'bg-red-100 text-red-700'
                      : tStatus === 'processing' || tStatus === 'pending'
                        ? 'bg-blue-100 text-blue-700 animate-pulse'
                        : 'bg-slate-100 text-slate-500'
                }`}
              >
                {tStatus === 'done'
                  ? 'Transcription OK'
                  : tStatus === 'failed'
                    ? 'Transcription échec'
                    : tStatus === 'processing'
                      ? 'Transcription…'
                      : tStatus === 'pending'
                        ? 'Transcription en attente'
                        : 'Transcription idle'}
              </span>
            )}
          </div>

          {item.description && (
            <p className="text-xs text-slate-500 mt-1 truncate">
              {item.description}
            </p>
          )}

          {/* Auto-tags + summary */}
          {tags?.domaine && (
            <div className="mt-2 flex items-center gap-2 flex-wrap text-xs">
              <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
                {tags.domaine}
              </span>
              <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
                {tags.niveau}
              </span>
              {tags.equipement && (
                <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
                  {tags.equipement}
                </span>
              )}
              {typeof tags.confidence === 'number' && (
                <span className="text-slate-400">
                  conf {Math.round(tags.confidence * 100)}%
                </span>
              )}
            </div>
          )}
          {tags?.summary && (
            <p className="text-xs text-slate-600 mt-1.5 italic">{tags.summary}</p>
          )}

          {/* Stats processing (PDF) */}
          {status === 'done' && item.processing && (
            <p className="text-xs text-slate-400 mt-1">
              {item.processing.pageCount} pages · {item.processing.chunksCount} chunks
              · {item.processing.charCount} chars
            </p>
          )}
          {status === 'failed' && item.processing?.error && (
            <p className="text-xs text-red-600 mt-1">
              Erreur : {item.processing.error}
            </p>
          )}

          {/* Stats transcription (Video) */}
          {item.type === 'video' && tStatus === 'done' && item.transcript && (
            <p className="text-xs text-slate-400 mt-1">
              {item.transcript.segments?.length || 0} segments ·{' '}
              {item.transcript.language} ·{' '}
              {item.transcript.text?.length || 0} chars
            </p>
          )}
          {tStatus === 'failed' && item.transcript?.error && (
            <p className="text-xs text-red-600 mt-1">
              Erreur transcription : {item.transcript.error}
            </p>
          )}

          <p className="text-xs text-slate-400 mt-1">
            {new Date(item.createdAt).toLocaleString('fr-FR')}
            {item.uploadedBy
              ? ` · par ${item.uploadedBy.firstName} ${item.uploadedBy.lastName}`
              : ''}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {item.cloudinary?.secureUrl && (
            <a
              href={item.cloudinary.secureUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-brand-600 hover:underline"
            >
              Voir fichier
            </a>
          )}
          {canReprocess && (
            <button
              onClick={onReprocess}
              className="text-xs text-slate-600 hover:text-brand-600"
            >
              {status === 'failed' ? 'Réessayer' : 'Retraiter'}
            </button>
          )}
          <button onClick={onDelete} className="text-xs text-red-600 hover:underline">
            Supprimer
          </button>
        </div>
      </div>
    </li>
  );
}
