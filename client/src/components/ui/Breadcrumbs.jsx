import { Link } from 'react-router-dom';

/**
 * Fil d'Ariane simple. items = [{ label, to? }] ; le dernier item est en gras
 * et n'est pas un lien (page courante).
 */
export default function Breadcrumbs({ items = [] }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Fil d'Ariane" className="text-xs text-slate-500 mb-3">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={i} className="flex items-center gap-1">
              {it.to && !isLast ? (
                <Link to={it.to} className="hover:underline hover:text-brand-600">
                  {it.label}
                </Link>
              ) : (
                <span className={isLast ? 'font-medium text-slate-700' : ''}>
                  {it.label}
                </span>
              )}
              {!isLast && <span aria-hidden>/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
