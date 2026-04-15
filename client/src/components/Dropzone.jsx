import { useCallback, useRef, useState } from 'react';

const DEFAULT_ACCEPT =
  'application/pdf,video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp';

const MAX_BYTES = 100 * 1024 * 1024;

function formatBytes(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Zone drag & drop réutilisable, indépendante du store.
 * Callbacks :
 *   - onFile(file) : file accepté
 *   - onError(msg) : file rejeté (taille/type)
 */
export default function Dropzone({
  onFile,
  onError,
  accept = DEFAULT_ACCEPT,
  selectedFile = null,
  disabled = false,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  const validate = useCallback(
    (file) => {
      if (file.size > MAX_BYTES) {
        onError?.(`Fichier trop volumineux (${formatBytes(file.size)} > 100 MB)`);
        return false;
      }
      const allowedList = accept.split(',').map((s) => s.trim());
      if (!allowedList.includes(file.type)) {
        onError?.(`Type non supporté : ${file.type || 'inconnu'}`);
        return false;
      }
      return true;
    },
    [accept, onError],
  );

  const handleFiles = useCallback(
    (files) => {
      const file = files?.[0];
      if (!file) return;
      if (validate(file)) onFile?.(file);
    },
    [onFile, validate],
  );

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (disabled) return;
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
          disabled
            ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
            : isDragging
              ? 'border-brand-500 bg-brand-50'
              : 'border-slate-300 hover:border-brand-400 hover:bg-slate-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />

        {selectedFile ? (
          <div>
            <p className="font-medium text-slate-700">{selectedFile.name}</p>
            <p className="text-xs text-slate-500 mt-1">
              {formatBytes(selectedFile.size)} · {selectedFile.type}
            </p>
            <p className="text-xs text-brand-500 mt-2">
              Cliquer ou glisser pour changer
            </p>
          </div>
        ) : (
          <div>
            <p className="font-medium text-slate-700">
              Glisser un fichier ici ou <span className="text-brand-600">parcourir</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">
              PDF, MP4/WebM/MOV, JPG/PNG/WebP · max 100 MB
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
