/**
 * Squelette générique animé. Utilisé partout pour les états de chargement
 * cohérents (cards, lignes de tableau, blocs texte).
 */
export default function LoadingSkeleton({
  variant = 'card',
  count = 3,
  className = '',
}) {
  const items = Array.from({ length: count });

  if (variant === 'list') {
    return (
      <div className={`space-y-2 ${className}`}>
        {items.map((_, i) => (
          <div
            key={i}
            className="h-12 bg-slate-100 rounded-lg animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (variant === 'text') {
    return (
      <div className={`space-y-2 ${className}`}>
        {items.map((_, i) => (
          <div
            key={i}
            className="h-3 bg-slate-100 rounded animate-pulse"
            style={{ width: `${100 - i * 10}%` }}
          />
        ))}
      </div>
    );
  }

  // card
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`}
    >
      {items.map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-xl shadow-sm p-5 space-y-3 animate-pulse"
        >
          <div className="flex gap-2">
            <div className="h-4 w-16 bg-slate-100 rounded-full" />
            <div className="h-4 w-12 bg-slate-100 rounded-full" />
          </div>
          <div className="h-5 bg-slate-200 rounded w-4/5" />
          <div className="h-3 bg-slate-100 rounded" />
          <div className="h-3 bg-slate-100 rounded w-3/4" />
        </div>
      ))}
    </div>
  );
}
