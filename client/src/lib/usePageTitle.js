import { useEffect } from 'react';

const SUFFIX = ' · Plateforme Formation';

/**
 * Hook qui maintient document.title à jour. Restaure la valeur précédente
 * au démontage pour éviter de laisser un titre obsolète sur la page suivante.
 */
export default function usePageTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    const previous = document.title;
    document.title = `${title}${SUFFIX}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
