import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';

import {
  fetchCurrentUser,
  selectAuthStatus,
  selectUser,
} from '../features/auth/authSlice.js';
import { getAccessToken } from '../lib/api.js';

/**
 * Garde une route : si pas authentifié, redirige vers /login en gardant le chemin d'origine.
 * Si un token existe en localStorage mais que le store n'a pas encore l'user, on le charge (hydratation).
 */
export default function ProtectedRoute({ children, roles }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const user = useSelector(selectUser);
  const status = useSelector(selectAuthStatus);

  useEffect(() => {
    if (!user && getAccessToken() && status !== 'loading') {
      dispatch(fetchCurrentUser());
    }
  }, [dispatch, user, status]);

  // Phase d'hydratation depuis localStorage
  if (status === 'hydrating' || status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-500">Chargement…</p>
      </div>
    );
  }

  // Pas de token ou fetchMe a échoué
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Contrôle de rôle
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md bg-white rounded-xl shadow-sm p-8 text-center">
          <h2 className="text-xl font-bold text-red-600 mb-2">Accès refusé</h2>
          <p className="text-slate-600">
            Cette page est réservée aux rôles : {roles.join(', ')}.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
