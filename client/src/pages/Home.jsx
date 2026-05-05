import { useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router-dom';

import { selectIsAuthenticated } from '../features/auth/authSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

const FEATURES = [
  {
    icon: '📚',
    title: 'Bibliothèque modulaire',
    body: 'Cours organisés par domaine et niveau, contenus vidéo + PDF avec sous-titres auto.',
  },
  {
    icon: '🎯',
    title: 'Quiz adaptatifs IRT',
    body: 'Le modèle Rasch ajuste la difficulté en temps réel selon ton niveau.',
  },
  {
    icon: '🔁',
    title: 'Révision espacée SM-2',
    body: 'L\'algorithme planifie automatiquement tes révisions au moment optimal.',
  },
  {
    icon: '🧠',
    title: 'Insights IA personnalisés',
    body: 'Recommandations, lacunes et readiness calculés à partir de ton historique.',
  },
];

export default function Home() {
  usePageTitle('Accueil');
  const isAuth = useSelector(selectIsAuthenticated);
  if (isAuth) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Hero */}
      <section className="relative bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-40 -left-40 w-[28rem] h-[28rem] rounded-full bg-white/5" />

        <div className="relative max-w-5xl mx-auto px-6 py-16 sm:py-24">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-md bg-white/15 backdrop-blur-sm flex items-center justify-center font-bold">
              F
            </div>
            <p className="font-semibold">Plateforme Formation Maintenance</p>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold leading-tight max-w-3xl mb-4">
            Forme tes techniciens, mesure leur progression.
          </h1>
          <p className="text-lg text-white/85 max-w-2xl mb-8">
            Bibliothèque de formations, quiz adaptatifs et insights IA pour
            accompagner chaque technicien dans sa montée en compétences.
          </p>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 bg-white text-brand-700 font-semibold py-3 px-6 rounded-md shadow-md hover:shadow-lg transition"
            >
              Se connecter
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 bg-white/15 backdrop-blur-sm border border-white/30 text-white font-semibold py-3 px-6 rounded-md hover:bg-white/20 transition"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-bold text-ink-800 text-center mb-2">
          Une plateforme pensée pour la maintenance industrielle
        </h2>
        <p className="text-ink-500 text-center mb-10 max-w-2xl mx-auto">
          Algorithmes éprouvés et IA générative au service de la formation
          continue.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5">
              <div className="w-12 h-12 rounded-lg bg-brand-100 text-brand-600 flex items-center justify-center text-2xl mb-3">
                {f.icon}
              </div>
              <h3 className="font-semibold text-ink-800 mb-1">{f.title}</h3>
              <p className="text-sm text-ink-500 leading-snug">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="max-w-5xl mx-auto px-6 py-6 text-center">
        <Link to="/health" className="text-xs text-ink-400 hover:text-brand-600">
          Vérifier la santé des services →
        </Link>
      </footer>
    </div>
  );
}
