import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import {
  clearLlm,
  selectLlmError,
  selectLlmHistory,
  selectLlmResult,
  selectLlmStatus,
  testLlm,
} from '../features/llm/llmSlice.js';

const DEMO_PROMPTS = [
  'Explique en 3 phrases la différence entre pression et débit dans un circuit hydraulique.',
  'Donne-moi une checklist de maintenance préventive pour une pompe centrifuge.',
  'Quels sont les 5 symboles hydrauliques les plus courants selon ISO 1219 ?',
];

export default function LlmTest() {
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
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-brand-700">Test LLM</h1>
            <p className="text-sm text-slate-500">
              Wrapper OpenRouter + Groq avec cache Redis · M5
            </p>
          </div>
          <Link to="/dashboard" className="text-sm text-slate-600 hover:underline">
            &larr; Retour dashboard
          </Link>
        </div>

        {/* Formulaire */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Prompt
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                required
                maxLength={2000}
                rows={4}
                disabled={isLoading}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 text-sm"
                placeholder="Pose une question au LLM..."
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {DEMO_PROMPTS.map((p) => (
                  <button
                    type="button"
                    key={p}
                    onClick={() => setPrompt(p)}
                    disabled={isLoading}
                    className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full"
                  >
                    {p.slice(0, 50)}…
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Provider
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  disabled={isLoading}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 disabled:bg-slate-50"
                >
                  <option value="openrouter">OpenRouter (Llama 3.3 70B)</option>
                  <option value="groq">Groq (Llama 3.3 rapide)</option>
                </select>
              </div>
              <div className="md:col-span-2 flex items-end">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={useCache}
                    onChange={(e) => setUseCache(e.target.checked)}
                    disabled={isLoading}
                    className="h-4 w-4"
                  />
                  Utiliser le cache Redis (TTL 6h)
                </label>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={isLoading || !prompt.trim()}
                className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-medium py-2 px-6 rounded-lg"
              >
                {isLoading ? 'Génération…' : 'Envoyer'}
              </button>
              <button
                type="button"
                onClick={() => dispatch(clearLlm())}
                className="text-slate-600 hover:text-slate-800 font-medium py-2 px-4"
              >
                Effacer
              </button>
            </div>
          </form>
        </div>

        {/* Erreur */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-4 mb-6">
            <p className="font-medium">{error.error || 'Erreur'}</p>
            <p>{error.message}</p>
            {error.message?.includes('API key not configured') && (
              <p className="text-xs mt-2">
                Ajoute <code>OPENROUTER_API_KEY</code> (ou{' '}
                <code>GROQ_API_KEY</code>) dans ton <code>.env</code> et relance
                le service Python.
              </p>
            )}
          </div>
        )}

        {/* Résultat */}
        {result && (
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <div className="flex items-center gap-2 flex-wrap mb-4">
              <h2 className="text-lg font-semibold">Réponse</h2>
              <Badge color={result.cached ? 'green' : 'blue'}>
                {result.cached ? 'Cache HIT' : 'Cache MISS'}
              </Badge>
              <Badge color="slate">{result.provider}</Badge>
              <Badge color="slate">{result.latency_ms} ms</Badge>
              {result.usage?.total_tokens != null && (
                <Badge color="slate">{result.usage.total_tokens} tokens</Badge>
              )}
            </div>

            <div className="text-xs text-slate-500 mb-2 font-mono truncate">
              {result.model}
            </div>

            <pre className="whitespace-pre-wrap text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4">
              {result.content}
            </pre>
          </div>
        )}

        {/* Historique — utile pour visualiser cache hit vs miss */}
        {history.length > 1 && (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-semibold mb-3">Historique</h2>
            <ul className="divide-y divide-slate-200">
              {history.map((h, idx) => (
                <li
                  key={idx}
                  className="py-2 flex items-center gap-3 text-sm text-slate-600"
                >
                  <Badge color={h.cached ? 'green' : 'blue'}>
                    {h.cached ? 'HIT' : 'MISS'}
                  </Badge>
                  <span className="text-xs">{h.latency_ms} ms</span>
                  <span className="text-xs text-slate-400 truncate">
                    {h.content.slice(0, 80)}…
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Badge({ children, color = 'slate' }) {
  const colors = {
    green: 'bg-green-100 text-green-700',
    blue: 'bg-blue-100 text-blue-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <span
      className={`text-xs font-medium px-2 py-0.5 rounded-full ${colors[color]}`}
    >
      {children}
    </span>
  );
}
