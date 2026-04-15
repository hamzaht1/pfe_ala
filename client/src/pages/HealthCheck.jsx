import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import { fetchServerHealth } from '../features/health/healthSlice.js';

export default function HealthCheck() {
  const dispatch = useDispatch();
  const { status, payload, error } = useSelector((state) => state.health);

  useEffect(() => {
    dispatch(fetchServerHealth());
  }, [dispatch]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-white rounded-xl shadow-sm p-8">
        <Link to="/" className="text-sm text-brand-600 hover:underline">
          &larr; Retour
        </Link>
        <h1 className="text-2xl font-bold mt-4 mb-6">Health check</h1>

        {status === 'loading' && (
          <p className="text-slate-500">Appel du backend Node en cours…</p>
        )}

        {status === 'ok' && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-700 font-medium mb-2">
              Backend Node.js OK
            </p>
            <pre className="text-xs text-slate-700 bg-white border rounded p-3 overflow-auto">
              {JSON.stringify(payload, null, 2)}
            </pre>
          </div>
        )}

        {status === 'error' && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-700 font-medium mb-2">Backend indisponible</p>
            <pre className="text-xs text-slate-700 bg-white border rounded p-3 overflow-auto">
              {JSON.stringify(error, null, 2)}
            </pre>
            <p className="text-xs text-slate-500 mt-3">
              Lance le serveur Node avec <code>cd server && npm run dev</code>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
