import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import Dropzone from '../components/Dropzone.jsx';
import Icon from '../components/layout/Icon.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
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
import usePageTitle from '../lib/usePageTitle.js';

const TYPE_LABEL = { pdf: 'PDF', video: 'Vidéo', html: 'HTML', quiz: 'Quiz' };
const TYPE_TONE = {
  pdf: 'badge-danger',
  video: 'badge-brand',
  html: 'badge-warning',
  quiz: 'badge-success',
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
const STATUS_TONE = {
  queued: 'badge-neutral',
  extracting: 'badge-info',
  tagging: 'badge-info',
  embedding: 'badge-info',
  done: 'badge-success',
  failed: 'badge-danger',
  idle: 'badge-neutral',
};

export default function Admin() {
  usePageTitle('Administration');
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
    if (!window.confirm('Supprimer ce contenu ? (Cloudinary + base + chunks)'))
      return;
    dispatch(deleteContent(id));
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Administration' },
          ]}
        />
        <h1 className="text-2xl font-bold text-ink-800">Contenus</h1>
        <p className="text-sm text-ink-500 mt-1">
          Upload + pipeline auto-tagging.
        </p>
      </div>

      {/* Upload */}
      <section className="card p-6">
        <h2 className="text-base font-semibold text-ink-800 mb-4">
          Uploader un contenu
        </h2>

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
              <label className="label">Titre</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                disabled={isUploading}
                className="input"
              />
            </div>
            <div>
              <label className="label">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                disabled={isUploading}
                placeholder="Optionnelle"
                className="input"
              />
            </div>
          </div>

          {(localError || (error && uploadStatus === 'error')) && (
            <div className="bg-danger-50 border border-danger-100 text-danger-700 text-sm rounded-md p-3">
              {localError || error?.message || 'Erreur upload'}
            </div>
          )}

          {isUploading && (
            <div>
              <div className="flex justify-between text-xs text-ink-500 mb-1">
                <span>Upload en cours…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-ink-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-brand-500 to-brand-600 h-2 transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {uploadStatus === 'ok' && lastUploaded && (
            <div className="bg-success-50 border border-success-100 text-success-700 text-sm rounded-md p-3">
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

          <button type="submit" disabled={isUploading || !file} className="btn-primary">
            {isUploading ? `Upload ${uploadProgress}%` : 'Envoyer'}
          </button>
        </form>
      </section>

      {/* Liste */}
      <section className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-ink-800">
              Contenus ({items.length})
            </h2>
            {hasProcessing && (
              <p className="text-xs text-ink-500">Polling auto (5s)</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dispatch(fetchContents({ limit: 20 }))}
            className="btn-ghost text-xs"
          >
            <Icon name="reviews" size={14} /> Rafraîchir
          </button>
        </div>

        {items.length === 0 ? (
          <p className="text-sm text-ink-500">Aucun contenu uploadé.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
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
      </section>
    </div>
  );
}

function ContentRow({ item, onDelete, onReprocess }) {
  const status = item.processing?.status || 'idle';
  const tStatus = item.transcript?.status || 'idle';
  const tags = item.aiTags;

  const canReprocess =
    (item.type === 'pdf' && (status === 'failed' || status === 'done')) ||
    (item.type === 'video' && (tStatus === 'failed' || tStatus === 'done'));

  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={TYPE_TONE[item.type] || 'badge-neutral'}>
              {TYPE_LABEL[item.type] || item.type}
            </span>
            <p className="font-medium text-ink-800 truncate">{item.title}</p>
            {item.type === 'pdf' && (
              <span className={STATUS_TONE[status] || STATUS_TONE.idle}>
                {STATUS_LABEL[status] || status}
              </span>
            )}
            {item.type === 'video' && (
              <span
                className={
                  tStatus === 'done'
                    ? 'badge-success'
                    : tStatus === 'failed'
                    ? 'badge-danger'
                    : tStatus === 'processing' || tStatus === 'pending'
                    ? 'badge-info'
                    : 'badge-neutral'
                }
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
            <p className="text-xs text-ink-500 mt-1 truncate">{item.description}</p>
          )}

          {tags?.domaine && (
            <div className="mt-2 flex items-center gap-2 flex-wrap text-xs">
              <span className="badge-info">{tags.domaine}</span>
              <span className="badge-info">{tags.niveau}</span>
              {tags.equipement && <span className="badge-info">{tags.equipement}</span>}
              {typeof tags.confidence === 'number' && (
                <span className="text-ink-400">
                  conf {Math.round(tags.confidence * 100)}%
                </span>
              )}
            </div>
          )}
          {tags?.summary && (
            <p className="text-xs text-ink-600 mt-1.5 italic">{tags.summary}</p>
          )}

          {status === 'done' && item.processing && (
            <p className="text-xs text-ink-400 mt-1">
              {item.processing.pageCount} pages · {item.processing.chunksCount} chunks
              · {item.processing.charCount} chars
            </p>
          )}
          {status === 'failed' && item.processing?.error && (
            <p className="text-xs text-danger-600 mt-1">
              Erreur : {item.processing.error}
            </p>
          )}

          {item.type === 'video' && tStatus === 'done' && item.transcript && (
            <p className="text-xs text-ink-400 mt-1">
              {item.transcript.segments?.length || 0} segments ·{' '}
              {item.transcript.language} ·{' '}
              {item.transcript.text?.length || 0} chars
            </p>
          )}
          {tStatus === 'failed' && item.transcript?.error && (
            <p className="text-xs text-danger-600 mt-1">
              Erreur transcription : {item.transcript.error}
            </p>
          )}

          <p className="text-xs text-ink-400 mt-1">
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
              className="text-xs text-ink-600 hover:text-brand-600"
            >
              {status === 'failed' ? 'Réessayer' : 'Retraiter'}
            </button>
          )}
          <button
            onClick={onDelete}
            className="text-xs text-danger-600 hover:underline"
          >
            Supprimer
          </button>
        </div>
      </div>
    </li>
  );
}
