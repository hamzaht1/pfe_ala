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
import usePageTitle from '../lib/usePageTitle.js';

export default function Login() {
  usePageTitle('Connexion');
  const dispatch = useDispatch();
  const location = useLocation();
  const status = useSelector(selectAuthStatus);
  const error = useSelector(selectAuthError);
  const isAuth = useSelector(selectIsAuthenticated);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
    <div className="min-h-screen flex bg-background">
      {/* Brand panel */}
      <aside className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 items-center justify-center p-12 text-white overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-40 -right-40 w-[28rem] h-[28rem] rounded-full bg-white/5" />
        <div className="absolute top-20 right-16 w-6 h-6 rounded-full bg-white/30" />
        <div className="absolute bottom-32 left-24 w-4 h-4 rounded-full bg-white/20" />

        <div className="relative max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center font-bold text-2xl">
              F
            </div>
            <div className="leading-tight">
              <p className="text-lg font-semibold">Plateforme</p>
              <p className="text-sm text-white/80">Formation Maintenance</p>
            </div>
          </div>

          <h2 className="text-3xl font-bold leading-tight mb-4">
            Forme tes équipes,
            <br />
            mesure leur progression.
          </h2>
          <p className="text-white/85 leading-relaxed">
            Bibliothèque de formations, quiz adaptatifs IRT, révision espacée
            SM-2 et insights IA personnalisés pour chaque technicien.
          </p>

          <ul className="mt-8 space-y-3 text-sm">
            {[
              'Recommandations IA personnalisées',
              'Quiz adaptatifs Rasch',
              'Révision espacée automatique',
              'Analytics complétion temps réel',
            ].map((feat) => (
              <li key={feat} className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs">
                  ✓
                </span>
                {feat}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Form */}
      <main className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-background">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-6">
            <div className="w-9 h-9 rounded-md bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-bold">
              F
            </div>
            <p className="font-semibold text-ink-800">Plateforme Formation</p>
          </div>

          <h1 className="text-2xl font-bold text-ink-800 mb-1">
            Bienvenue 👋
          </h1>
          <p className="text-sm text-ink-500 mb-8">
            Connecte-toi pour reprendre ta formation.
          </p>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input"
                placeholder="admin@pfe.local"
                autoComplete="email"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="label !mb-0">Mot de passe</label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-xs text-brand-600 hover:underline"
                >
                  {showPassword ? 'Masquer' : 'Afficher'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="input"
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="bg-danger-50 border border-danger-100 text-danger-700 text-sm rounded-md p-3">
                {error.message || 'Erreur de connexion'}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full"
            >
              {isLoading ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>

          <p className="text-sm text-ink-500 mt-6 text-center">
            Pas de compte ?{' '}
            <Link to="/register" className="text-brand-600 font-medium hover:underline">
              Créer un compte
            </Link>
          </p>

          <details className="mt-8 text-xs text-ink-500 bg-card border border-ink-200 rounded-md p-3">
            <summary className="cursor-pointer font-medium text-ink-600">
              Comptes de démo (seed)
            </summary>
            <ul className="mt-3 space-y-1 font-mono">
              <li>admin@pfe.local / Admin123!</li>
              <li>manager@pfe.local / Manager123!</li>
              <li>ahmed.bensaid@pfe.local / Tech123!</li>
              <li>laura.martin@pfe.local / Tech123!</li>
            </ul>
          </details>
        </div>
      </main>
    </div>
  );
}
