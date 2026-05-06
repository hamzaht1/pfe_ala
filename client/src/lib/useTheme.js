import { useEffect, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'theme';
const listeners = new Set();

function getStored() {
  if (typeof localStorage === 'undefined') return 'light';
  return localStorage.getItem(STORAGE_KEY) || 'light';
}

function applyToDom(theme) {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
}

export function setTheme(theme) {
  localStorage.setItem(STORAGE_KEY, theme);
  applyToDom(theme);
  listeners.forEach((cb) => cb());
}

function subscribe(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/**
 * Lit + observe le thème courant ('light' | 'dark').
 * Le thème est persisté dans localStorage et appliqué via la classe `.dark` sur <html>.
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getStored, () => 'light');

  // Sync DOM si désynchronisé (premier render après hydratation)
  useEffect(() => {
    applyToDom(theme);
  }, [theme]);

  return [theme, (next) => setTheme(next)];
}

/**
 * À appeler au tout premier rendu (avant le mount React idéalement)
 * pour éviter le flash blanc en chargeant la page directement en dark.
 */
export function bootstrapTheme() {
  if (typeof document === 'undefined') return;
  applyToDom(getStored());
}
