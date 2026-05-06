import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import {
  clearLlm,
  selectLlmError,
  selectLlmHistory,
  selectLlmResult,
  selectLlmStatus,
  testLlm,
} from '../features/llm/llmSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const DEMO_PROMPTS = [
  'Explique en 3 phrases la différence entre pression et débit dans un circuit hydraulique.',
  'Donne-moi une checklist de maintenance préventive pour une pompe centrifuge.',
  'Quels sont les 5 symboles hydrauliques les plus courants selon ISO 1219 ?',
];

export default function LlmTest() {
  usePageTitle('Test LLM');
  const dispatch = useDispatch();
  const status = useSelector(selectLlmStatus);
  const result = useSelector(selectLlmResult);
  const history = useSelector(selectLlmHistory);
  const error = useSelector(selectLlmError);

  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState('openrouter');
  const [useCache, setUseCache] = useState(true);

  const isLoading = status === 'loading';

  const submit = (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    dispatch(testLlm({ prompt, provider, useCache }));
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Admin', to: '/admin' },
            { label: 'Test LLM' },
          ]}
        />
        <h1 className="text-2xl font-bold text-ink-800">Test LLM</h1>
        <p className="text-sm text-ink-500 mt-1">
          Wrapper OpenRouter + Groq avec cache Redis.
        </p>
      </div>

      <div className="card p-6">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Prompt</label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              required
              maxLength={2000}
              rows={4}
              disabled={isLoading}
              className="input"
              placeholder="Pose une question au LLM…"
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {DEMO_PROMPTS.map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setPrompt(p)}
                  disabled={isLoading}
                  className="text-xs bg-ink-100 hover:bg-brand-100 hover:text-brand-700 text-ink-600 px-2.5 py-1 rounded-full transition"
                >
                  {p.slice(0, 50)}…
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                disabled={isLoading}
                className="input"
              >
                <option value="openrouter">OpenRouter (Llama 3.3 70B)</option>
                <option value="groq">Groq (Llama 3.3 rapide)</option>
              </select>
            </div>
            <div className="md:col-span-2 flex items-end">
              <label className="flex items-center gap-2 text-sm text-ink-700">
                <input
                  type="checkbox"
                  checked={useCache}
                  onChange={(e) => setUseCache(e.target.checked)}
                  disabled={isLoading}
                  className="rounded border-ink-300 text-brand-500 focus:ring-brand-500"
                />
                Utiliser le cache Redis (TTL 6h)
              </label>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              className="btn-primary"
            >
              {isLoading ? 'Génération…' : 'Envoyer'}
            </button>
            <button
              type="button"
              onClick={() => dispatch(clearLlm())}
              className="btn-ghost"
            >
              Effacer
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="bg-danger-50 border border-danger-100 text-danger-700 text-sm rounded-md p-4">
          <p className="font-medium">{error.error || 'Erreur'}</p>
          <p>{error.message}</p>
          {error.message?.includes('API key not configured') && (
            <p className="text-xs mt-2">
              Ajoute <code className="bg-ink-100 px-1 rounded">OPENROUTER_API_KEY</code> (ou{' '}
              <code className="bg-ink-100 px-1 rounded">GROQ_API_KEY</code>) dans ton{' '}
              <code className="bg-ink-100 px-1 rounded">.env</code> et relance le service Python.
            </p>
          )}
        </div>
      )}

      {result && (
        <div className="card p-6">
          <div className="flex items-center gap-2 flex-wrap mb-4">
            <h2 className="text-base font-semibold text-ink-800">Réponse</h2>
            <span className={result.cached ? 'badge-success' : 'badge-info'}>
              {result.cached ? 'Cache HIT' : 'Cache MISS'}
            </span>
            <span className="badge-neutral">{result.provider}</span>
            <span className="badge-neutral">{result.latency_ms} ms</span>
            {result.usage?.total_tokens != null && (
              <span className="badge-neutral">{result.usage.total_tokens} tokens</span>
            )}
          </div>

          <div className="text-xs text-ink-500 mb-2 font-mono truncate">
            {result.model}
          </div>

          <pre className="whitespace-pre-wrap text-sm text-ink-700 bg-ink-50 border border-ink-100 rounded-md p-4">
            {result.content}
          </pre>
        </div>
      )}

      {history.length > 1 && (
        <div className="card p-6">
          <h2 className="text-base font-semibold text-ink-800 mb-3">Historique</h2>
          <ul className="divide-y divide-ink-100">
            {history.map((h, idx) => (
              <li
                key={idx}
                className="py-2 flex items-center gap-3 text-sm text-ink-600"
              >
                <span className={h.cached ? 'badge-success' : 'badge-info'}>
                  {h.cached ? 'HIT' : 'MISS'}
                </span>
                <span className="text-xs">{h.latency_ms} ms</span>
                <span className="text-xs text-ink-400 truncate">
                  {h.content.slice(0, 80)}…
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
