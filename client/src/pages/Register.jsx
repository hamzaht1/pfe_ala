import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router-dom';

import {
  clearAuthError,
  registerUser,
  selectAuthError,
  selectAuthStatus,
  selectIsAuthenticated,
} from '../features/auth/authSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

export default function Register() {
  usePageTitle('Créer un compte');
  const dispatch = useDispatch();
  const status = useSelector(selectAuthStatus);
  const error = useSelector(selectAuthError);
  const isAuth = useSelector(selectIsAuthenticated);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  if (isAuth) return <Navigate to="/dashboard" replace />;

  const update = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    dispatch(registerUser(form));
  };

  const isLoading = status === 'loading';

  return (
    <div className="min-h-screen flex bg-background">
      {/* Brand panel */}
      <aside className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 items-center justify-center p-12 text-white overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-40 -right-40 w-[28rem] h-[28rem] rounded-full bg-white/5" />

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
            Rejoins l'équipe.
          </h2>
          <p className="text-white/85 leading-relaxed">
            Crée ton compte apprenant en quelques secondes et commence ta
            première formation.
          </p>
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

          <h1 className="text-2xl font-bold text-ink-800 mb-1">Créer un compte</h1>
          <p className="text-sm text-ink-500 mb-8">
            Rôle attribué par défaut : apprenant.
          </p>

          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Prénom</label>
                <input
                  type="text"
                  value={form.firstName}
                  onChange={update('firstName')}
                  required
                  maxLength={50}
                  className="input"
                />
              </div>
              <div>
                <label className="label">Nom</label>
                <input
                  type="text"
                  value={form.lastName}
                  onChange={update('lastName')}
                  required
                  maxLength={50}
                  className="input"
                />
              </div>
            </div>

            <div>
              <label className="label">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={update('email')}
                required
                className="input"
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
                value={form.password}
                onChange={update('password')}
                required
                minLength={8}
                className="input"
                autoComplete="new-password"
              />
              <p className="text-xs text-ink-400 mt-1">
                Min. 8 caractères, une majuscule, une minuscule, un chiffre.
              </p>
            </div>

            {error && (
              <div className="bg-danger-50 border border-danger-100 text-danger-700 text-sm rounded-md p-3">
                <p className="font-medium">{error.message || 'Erreur'}</p>
                {error.issues?.length > 0 && (
                  <ul className="list-disc ml-5 mt-1">
                    {error.issues.map((i) => (
                      <li key={i.path}>
                        {i.path}: {i.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full"
            >
              {isLoading ? 'Création…' : 'Créer le compte'}
            </button>
          </form>

          <p className="text-sm text-ink-500 mt-6 text-center">
            Déjà inscrit ?{' '}
            <Link to="/login" className="text-brand-600 font-medium hover:underline">
              Se connecter
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
