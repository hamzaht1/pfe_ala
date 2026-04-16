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
    return (
      <VideoPlayer
        src={url}
        type={content.cloudinary?.format ? `video/${content.cloudinary.format}` : 'video/mp4'}
      />
    );
  }

  if (content.type === 'pdf') {
    if (!url) return <EmptyPlaceholder label="PDF indisponible" />;
    return <PdfViewer src={url} />;
  }

  if (content.type === 'html') {
    return (
      <div
        className="prose prose-sm max-w-none bg-white border border-slate-200 rounded-lg p-4"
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
    <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center text-sm text-slate-500">
      {label}
    </div>
  );
}
