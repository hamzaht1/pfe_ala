import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-xl shadow-sm p-10 text-center">
        <h1 className="text-3xl font-bold text-brand-700 mb-2">
          Plateforme Formation Maintenance
        </h1>
        <p className="text-slate-600 mb-8">
          M1 — Squelette du monorepo fonctionnel.
        </p>
        <div className="flex flex-col gap-3">
          <Link
            to="/health"
            className="inline-block bg-brand-600 hover:bg-brand-700 text-white font-medium py-2 px-4 rounded-lg transition"
          >
            Vérifier la santé des services
          </Link>
          <span className="text-xs text-slate-400">
            Frontend : React + Vite + Tailwind + Redux + Router
          </span>
        </div>
      </div>
    </div>
  );
}
