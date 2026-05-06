import { useCallback, useRef } from 'react';

import PdfViewer from './PdfViewer.jsx';
import TranscriptPanel from './TranscriptPanel.jsx';
import VideoPlayer from './VideoPlayer.jsx';

/**
 * Dispatcher : rend le bon player selon content.type, et la transcription
 * en panneau pliable sous la vidéo si elle est disponible.
 */
export default function ContentPlayer({ content }) {
  const playerRef = useRef(null);

  const handleSeek = useCallback((seconds) => {
    const p = playerRef.current;
    if (!p || typeof seconds !== 'number') return;
    try {
      p.currentTime(seconds);
      const playPromise = p.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    } catch {
      // ignore — player détruit
    }
  }, []);

  const handlePlayerReady = useCallback((p) => {
    playerRef.current = p;
  }, []);

  if (!content) return null;
  const url = content.cloudinary?.secureUrl || content.cloudinary?.url;

  if (content.type === 'video') {
    if (!url) return <EmptyPlaceholder label="Vidéo indisponible" />;
    const hasSubs = content.transcript?.status === 'done';
    const subsUrl = hasSubs
      ? `/api/content/${content._id}/subtitles.vtt`
      : null;
    return (
      <div>
        <VideoPlayer
          src={url}
          type={
            content.cloudinary?.format
              ? `video/${content.cloudinary.format}`
              : 'video/mp4'
          }
          subtitlesUrl={subsUrl}
          subtitlesLang={content.transcript?.language || 'fr'}
          onReady={handlePlayerReady}
        />
        <TranscriptPanel
          transcript={content.transcript}
          contentItemId={content._id}
          existingSummary={content.aiTags?.summary || null}
          onSeek={handleSeek}
        />
      </div>
    );
  }

  if (content.type === 'pdf') {
    if (!url) return <EmptyPlaceholder label="PDF indisponible" />;
    return <PdfViewer src={url} />;
  }

  if (content.type === 'html') {
    return (
      <div
        className="prose prose-sm max-w-none bg-card border border-ink-200 rounded-md p-4 text-ink-800"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: content.htmlContent || '' }}
      />
    );
  }

  if (content.type === 'quiz') {
    return <EmptyPlaceholder label="Quiz — à implémenter au Sprint 2" />;
  }

  return <EmptyPlaceholder label={`Type inconnu : ${content.type}`} />;
}

function EmptyPlaceholder({ label }) {
  return (
    <div className="border border-dashed border-ink-300 rounded-md p-6 text-center text-sm text-ink-500">
      {label}
    </div>
  );
}
