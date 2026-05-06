import PdfViewer from './PdfViewer.jsx';
import VideoPlayer from './VideoPlayer.jsx';

/**
 * Dispatcher : rend le bon player selon content.type.
 */
export default function ContentPlayer({ content }) {
  if (!content) return null;
  const url = content.cloudinary?.secureUrl || content.cloudinary?.url;

  if (content.type === 'video') {
    if (!url) return <EmptyPlaceholder label="Vidéo indisponible" />;
    const hasSubs = content.transcript?.status === 'done';
    // L'endpoint VTT est public (balise <track> n'envoie pas le JWT)
    const subsUrl = hasSubs
      ? `/api/content/${content._id}/subtitles.vtt`
      : null;
    return (
      <div>
        <VideoPlayer
          src={url}
          type={content.cloudinary?.format ? `video/${content.cloudinary.format}` : 'video/mp4'}
          subtitlesUrl={subsUrl}
          subtitlesLang={content.transcript?.language || 'fr'}
        />
        {content.transcript?.status && content.transcript.status !== 'done' && (
          <p className="text-xs text-ink-500 mt-1 italic">
            {content.transcript.status === 'processing'
              ? 'Transcription en cours…'
              : content.transcript.status === 'failed'
                ? `Transcription indisponible : ${content.transcript.error || 'erreur'}`
                : 'Transcription en attente'}
          </p>
        )}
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
