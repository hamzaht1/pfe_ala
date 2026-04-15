import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation } from 'react-router-dom';

import {
  clearAuthError,
  loginUser,
  selectAuthError,
  selectAuthStatus,
  selectIsAuthenticated,
} from '../features/auth/authSlice.js';

export default function Login() {
  const dispatch = useDispatch();
  const location = useLocation();
  const status = useSelector(selectAuthStatus);
  const error = useSelector(selectAuthError);
  const isAuth = useSelector(selectIsAuthenticated);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  if (isAuth) {
    const from = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={from} replace />;
  }

  const submit = (e) => {
    e.preventDefault();
    dispatch(loginUser({ email, password }));
  };

  const isLoading = status === 'loading';

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-xl shadow-sm p-8">
        <h1 className="text-2xl font-bold text-brand-700 mb-1">Connexion</h1>
        <p className="text-sm text-slate-500 mb-6">
          Plateforme Formation Maintenance
        </p>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
              placeholder="admin@pfe.local"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Mot de passe
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">
              {error.message || 'Erreur de connexion'}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-medium py-2 px-4 rounded-lg transition"
          >
            {isLoading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <p className="text-sm text-slate-500 mt-6 text-center">
          Pas de compte ?{' '}
          <Link to="/register" className="text-brand-600 hover:underline">
            Créer un compte
          </Link>
        </p>

        <details className="mt-6 text-xs text-slate-400">
          <summary className="cursor-pointer">Comptes de démo (seed)</summary>
          <ul className="mt-2 space-y-0.5">
            <li>admin@pfe.local / Admin123!</li>
            <li>manager@pfe.local / Manager123!</li>
            <li>ahmed.bensaid@pfe.local / Tech123!</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
