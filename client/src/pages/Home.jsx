import { useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router-dom';

import { selectIsAuthenticated } from '../features/auth/authSlice.js';

export default function Home() {
  const isAuth = useSelector(selectIsAuthenticated);
  if (isAuth) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="max-w-xl w-full bg-white rounded-xl shadow-sm p-10 text-center">
        <h1 className="text-3xl font-bold text-brand-700 mb-2">
          Plateforme Formation Maintenance
        </h1>
        <p className="text-slate-600 mb-8">
          Formation continue pour techniciens de maintenance industrielle.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/login"
            className="bg-brand-600 hover:bg-brand-700 text-white font-medium py-2 px-6 rounded-lg transition"
          >
            Se connecter
          </Link>
          <Link
            to="/register"
            className="bg-white border border-brand-600 text-brand-700 hover:bg-brand-50 font-medium py-2 px-6 rounded-lg transition"
          >
            Créer un compte
          </Link>
        </div>

        <p className="text-xs text-slate-400 mt-8">
          <Link to="/health" className="hover:underline">
            Vérifier la santé des services
          </Link>
        </p>
      </div>
    </div>
  );
}
