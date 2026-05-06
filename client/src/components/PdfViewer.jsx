import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Worker pdf.js servi depuis le CDN (dev-friendly, évite la config Vite).
// Pour la prod, bundler via import.meta.url serait plus robuste.
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

export default function PdfViewer({ src, maxWidth = 800 }) {
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const onLoadSuccess = (pdf) => {
    setNumPages(pdf.numPages);
    setLoading(false);
  };

  const onLoadError = (err) => {
    setLoading(false);
    setError(err.message || 'Impossible de charger le PDF');
  };

  return (
    <div className="border border-ink-200 rounded-md bg-ink-50 p-3">
      <div className="flex items-center justify-between mb-2 text-xs">
        <div className="space-x-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
            className="bg-card border border-ink-200 rounded px-2 py-1 disabled:opacity-40 text-ink-700"
          >
            Précédent
          </button>
          <button
            onClick={() => setPage((p) => Math.min(numPages, p + 1))}
            disabled={page >= numPages || loading}
            className="bg-card border border-ink-200 rounded px-2 py-1 disabled:opacity-40 text-ink-700"
          >
            Suivant
          </button>
        </div>
        <span className="text-ink-500">
          {loading ? 'Chargement…' : `Page ${page} / ${numPages}`}
        </span>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="text-brand-600 hover:underline"
        >
          Ouvrir
        </a>
      </div>

      {error ? (
        <div className="text-sm text-danger-600 p-4">{error}</div>
      ) : (
        <div className="flex justify-center bg-card rounded">
          <Document
            file={src}
            onLoadSuccess={onLoadSuccess}
            onLoadError={onLoadError}
            loading={
              <div className="text-sm text-ink-500 p-6">Chargement PDF…</div>
            }
          >
            <Page
              pageNumber={page}
              width={maxWidth}
              renderTextLayer
              renderAnnotationLayer={false}
            />
          </Document>
        </div>
      )}
    </div>
  );
}
