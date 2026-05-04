/**
 * Bandeau d'erreur cohérent. Optionnellement permet de retry.
 */
export default function ErrorBanner({ message, onRetry, className = '' }) {
  return (
    <div
      role="alert"
      className={`bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 flex items-start justify-between gap-3 ${className}`}
    >
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm">Une erreur est survenue</p>
        {message && <p className="text-xs mt-0.5 opacity-90">{message}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-sm font-medium hover:underline shrink-0"
        >
          Réessayer
        </button>
      )}
    </div>
  );
}
