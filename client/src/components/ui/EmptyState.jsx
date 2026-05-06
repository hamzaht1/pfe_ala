/**
 * Bloc "vide" cohérent : icône, titre, description, action optionnelle.
 */
export default function EmptyState({ icon = '📭', title, description, action }) {
  return (
    <div className="card p-10 text-center">
      <p className="text-4xl mb-3" aria-hidden>
        {icon}
      </p>
      <p className="font-semibold text-ink-800 mb-1">{title}</p>
      {description && (
        <p className="text-sm text-ink-500 max-w-md mx-auto mb-4">
          {description}
        </p>
      )}
      {action}
    </div>
  );
}
