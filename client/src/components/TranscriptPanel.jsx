import { useMemo, useState } from 'react';

import api from '../lib/api.js';
import Icon from './layout/Icon.jsx';

/**
 * Panneau de transcription pour une vidéo.
 *
 * Props :
 *   - transcript : objet { text, segments[], language, status, error }
 *   - contentItemId : ID du ContentItem (pour générer le résumé via API)
 *   - existingSummary : aiTags.summary déjà calculé (pré-affiché si présent)
 *   - onSeek    : fonction (timeSec) => void, pour sauter à un moment précis
 */
export default function TranscriptPanel({
  transcript,
  contentItemId,
  existingSummary = null,
  onSeek,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  if (!transcript) return null;

  if (transcript.status !== 'done') {
    return <TranscriptStatus transcript={transcript} />;
  }

  const hasSegments =
    Array.isArray(transcript.segments) && transcript.segments.length > 0;
  if (!hasSegments && !transcript.text) return null;

  const langLabel =
    transcript.language === 'fr'
      ? 'Français'
      : (transcript.language || 'auto').toUpperCase();

  return (
    <div className="mt-3 border border-ink-200 rounded-md bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-ink-50 transition"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2 text-sm">
          <span className="badge-success">CC</span>
          <span className="font-medium text-ink-800">Transcription</span>
          <span className="text-xs text-ink-400">· {langLabel}</span>
          {hasSegments && (
            <span className="text-xs text-ink-400">
              · {transcript.segments.length} segments
            </span>
          )}
        </div>
        <Icon
          name="chevronDown"
          size={16}
          className={`text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-ink-100 p-4 space-y-4">
          {contentItemId && (
            <SummarySection
              contentItemId={contentItemId}
              existingSummary={existingSummary}
            />
          )}
          <SearchBox value={query} onChange={setQuery} />
          {hasSegments ? (
            <SegmentsList
              segments={transcript.segments}
              query={query}
              onSeek={onSeek}
            />
          ) : (
            <PlainText text={transcript.text} query={query} />
          )}
        </div>
      )}
    </div>
  );
}

function SummarySection({ contentItemId, existingSummary }) {
  const [summary, setSummary] = useState(existingSummary);
  const [status, setStatus] = useState(existingSummary ? 'cached' : 'idle');
  const [error, setError] = useState(null);

  async function generate(force = false) {
    setStatus('loading');
    setError(null);
    try {
      const { data } = await api.post(
        `/content/${contentItemId}/summarize-video`,
        { forceRefresh: force },
      );
      setSummary(data.summary);
      setStatus(data.cached ? 'cached' : 'fresh');
    } catch (err) {
      setStatus('error');
      setError(err.response?.data?.message || err.message);
    }
  }

  return (
    <div className="bg-brand-50 border border-brand-100 rounded-md p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-sm">
          <Icon name="sparkles" size={16} className="text-brand-600" />
          <span className="font-semibold text-brand-700">Résumé IA</span>
          {status === 'cached' && summary && (
            <span className="badge-neutral text-[10px]">en cache</span>
          )}
          {status === 'fresh' && (
            <span className="badge-success text-[10px]">généré</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => generate(status === 'cached')}
          disabled={status === 'loading'}
          className="text-xs text-brand-600 hover:underline disabled:opacity-50"
        >
          {status === 'loading'
            ? 'Génération…'
            : summary
            ? '↻ Régénérer'
            : 'Générer le résumé'}
        </button>
      </div>

      {status === 'loading' && !summary && (
        <p className="text-sm text-ink-500 italic">
          Lecture de la transcription par le LLM…
        </p>
      )}
      {summary && (
        <div className="text-sm text-ink-800 leading-relaxed whitespace-pre-wrap">
          {summary}
        </div>
      )}
      {status === 'error' && (
        <p className="text-xs text-danger-700">{error}</p>
      )}
      {!summary && status === 'idle' && (
        <p className="text-xs text-ink-500 italic">
          Clique sur « Générer le résumé » pour obtenir une synthèse en 2-3
          phrases + points clés via Claude/Gemini.
        </p>
      )}
    </div>
  );
}

function TranscriptStatus({ transcript }) {
  const status = transcript.status;
  if (status === 'pending' || status === 'processing') {
    return (
      <div className="mt-3 flex items-center gap-2 text-xs text-ink-500 px-3 py-2 bg-info-50 border border-info-100 rounded-md">
        <span className="w-2 h-2 bg-info-500 rounded-full animate-pulse" />
        Transcription en cours…
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="mt-3 text-xs text-danger-700 px-3 py-2 bg-danger-50 border border-danger-100 rounded-md">
        Transcription indisponible : {transcript.error || 'erreur'}
      </div>
    );
  }
  return null;
}

function SearchBox({ value, onChange }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
        <Icon name="search" size={16} />
      </span>
      <input
        type="search"
        placeholder="Chercher dans la transcription…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input pl-9 text-sm"
      />
    </div>
  );
}

function SegmentsList({ segments, query, onSeek }) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return segments;
    return segments.filter((s) => (s.text || '').toLowerCase().includes(q));
  }, [segments, query]);

  if (filtered.length === 0) {
    return (
      <p className="text-xs text-ink-400 italic">
        Aucun segment ne contient « {query} ».
      </p>
    );
  }

  return (
    <ol className="max-h-96 overflow-y-auto space-y-1 pr-1">
      {filtered.map((s, i) => (
        <li key={i}>
          <button
            type="button"
            onClick={() => onSeek?.(s.start)}
            className="w-full flex gap-3 text-left text-sm px-2 py-1.5 rounded-md hover:bg-brand-50 transition group"
          >
            <span className="font-mono text-xs text-brand-600 group-hover:text-brand-700 shrink-0 w-12 tabular-nums pt-0.5">
              {formatTime(s.start)}
            </span>
            <span className="text-ink-700 leading-snug">
              {highlight(s.text || '', query)}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function PlainText({ text, query }) {
  return (
    <div className="max-h-96 overflow-y-auto text-sm text-ink-700 leading-relaxed whitespace-pre-wrap">
      {highlight(text, query)}
    </div>
  );
}

function highlight(text, query) {
  const q = query.trim();
  if (!q || q.length < 2) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(re);
  return parts.map((p, i) =>
    re.test(p) ? (
      <mark key={i} className="bg-warning-100 text-warning-700 rounded px-0.5">
        {p}
      </mark>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

function formatTime(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds)) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
