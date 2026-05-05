import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import { fetchServerHealth } from '../features/health/healthSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

export default function HealthCheck() {
  usePageTitle('Health check');
  const dispatch = useDispatch();
  const { status, payload, error } = useSelector((state) => state.health);

  useEffect(() => {
    dispatch(fetchServerHealth());
  }, [dispatch]);

  return (
    <div className="min-h-screen p-6 bg-ink-50">
      <div className="max-w-2xl mx-auto pt-8">
        <Link to="/" className="text-sm text-brand-600 hover:underline">
          &larr; Retour
        </Link>
        <h1 className="text-2xl font-bold text-ink-800 mt-4 mb-1">Health check</h1>
        <p className="text-sm text-ink-500 mb-6">
          État des 3 services : Node API, Python AI, MongoDB.
        </p>

        {status === 'loading' && (
          <div className="card p-6 text-ink-500">
            Appel du backend Node en cours…
          </div>
        )}

        {status === 'ok' && (
          <div className="card overflow-hidden">
            <div className="p-4 bg-success-50 border-b border-success-100 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-success-500 text-white flex items-center justify-center font-bold">
                ✓
              </span>
              <p className="text-success-700 font-semibold">
                Backend Node.js opérationnel
              </p>
            </div>
            <pre className="p-4 text-xs text-ink-700 overflow-auto bg-ink-50">
              {JSON.stringify(payload, null, 2)}
            </pre>
          </div>
        )}

        {status === 'error' && (
          <div className="card overflow-hidden">
            <div className="p-4 bg-danger-50 border-b border-danger-100 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-danger-500 text-white flex items-center justify-center font-bold">
                !
              </span>
              <p className="text-danger-700 font-semibold">Backend indisponible</p>
            </div>
            <pre className="p-4 text-xs text-ink-700 overflow-auto bg-ink-50">
              {JSON.stringify(error, null, 2)}
            </pre>
            <div className="p-4 text-xs text-ink-500 border-t border-ink-100">
              Lance le serveur Node avec{' '}
              <code className="bg-ink-100 px-1.5 py-0.5 rounded">
                cd server && npm run dev
              </code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
