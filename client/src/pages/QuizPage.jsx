import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Icon from '../components/layout/Icon.jsx';
import { selectUser } from '../features/auth/authSlice.js';
import {
  fetchResults,
  proceedToNext,
  resetQuiz,
  selectCurrentQuestion,
  selectQuizError,
  selectQuizFeedback,
  selectQuizResults,
  selectQuizScore,
  selectQuizSession,
  selectQuizStatus,
  startQuiz,
  submitAnswer,
} from '../features/quiz/quizSlice.js';
import usePageTitle from '../lib/usePageTitle.js';

export default function QuizPage() {
  usePageTitle('Quiz');
  const { moduleId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const status = useSelector(selectQuizStatus);
  const question = useSelector(selectCurrentQuestion);
  const feedback = useSelector(selectQuizFeedback);
  const session = useSelector(selectQuizSession);
  const score = useSelector(selectQuizScore);
  const results = useSelector(selectQuizResults);
  const error = useSelector(selectQuizError);
  const user = useSelector(selectUser);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    dispatch(resetQuiz());
    dispatch(startQuiz({ moduleId }));
    return () => dispatch(resetQuiz());
  }, [dispatch, moduleId]);

  if (status === 'loading' && !question) {
    return (
      <Shell>
        <p className="text-ink-500">Chargement du quiz…</p>
      </Shell>
    );
  }
  if (status === 'error') {
    // Cas spécifique : module sans questions générées
    if (error?.error === 'NoQuestions') {
      return (
        <Shell>
          <div className="card p-8 text-center">
            <p className="text-4xl mb-3" aria-hidden>
              📝
            </p>
            <p className="font-semibold text-ink-800 mb-2">
              Pas encore de quiz pour ce module
            </p>
            <p className="text-sm text-ink-500 max-w-md mx-auto mb-5">
              {isAdmin
                ? 'Génère un quiz IA depuis l\'édition du cours, puis reviens.'
                : 'L\'administrateur n\'a pas encore généré le quiz pour ce module. Reviens plus tard.'}
            </p>
            <div className="flex gap-2 justify-center">
              <Link to="/library" className="btn-secondary">
                ← Retour
              </Link>
              {isAdmin && (
                <Link to="/admin/courses" className="btn-primary">
                  Aller à l'édition
                </Link>
              )}
            </div>
          </div>
        </Shell>
      );
    }
    return (
      <Shell>
        <div className="bg-danger-50 border border-danger-100 text-danger-700 rounded-md p-4">
          <p className="font-medium">Erreur</p>
          <p className="text-sm">
            {error?.message || 'Impossible de démarrer le quiz'}
          </p>
        </div>
        <Link to="/library" className="text-sm text-brand-600 hover:underline mt-4 block">
          ← Retour bibliothèque
        </Link>
      </Shell>
    );
  }
  if (status === 'completed') {
    return (
      <ResultsView
        score={score}
        session={session}
        results={results}
        onFetchResults={() => dispatch(fetchResults(session.sessionId))}
        onBack={() => navigate('/library')}
      />
    );
  }

  return (
    <Shell>
      {/* Topbar minimal pour le mode quiz */}
      <div className="flex items-center justify-between mb-4">
        <Link
          to="/library"
          className="text-sm text-ink-500 hover:text-ink-800 flex items-center gap-1"
        >
          <Icon name="close" size={16} />
          Quitter
        </Link>
        <p className="text-sm text-ink-600">
          Question {session.currentIndex + 1} / {session.totalQuestions}
        </p>
        <p className="text-sm text-ink-500">
          {session.correctAnswers} <span className="text-ink-400">bonne{session.correctAnswers > 1 ? 's' : ''}</span>
        </p>
      </div>

      <div className="w-full bg-ink-100 rounded-full h-2 mb-8 overflow-hidden">
        <div
          className="bg-gradient-to-r from-brand-500 to-brand-600 h-2 transition-all"
          style={{
            width: `${
              ((session.currentIndex + (feedback ? 1 : 0)) /
                session.totalQuestions) *
              100
            }%`,
          }}
        />
      </div>

      {question && status === 'playing' && (
        <QuestionCard
          question={question}
          onSubmit={(answer) =>
            dispatch(
              submitAnswer({
                sessionId: session.sessionId,
                ...answer,
                timeSpentMs: 0,
              }),
            )
          }
        />
      )}

      {status === 'feedback' && feedback && (
        <FeedbackCard
          feedback={feedback}
          question={question}
          onNext={() => dispatch(proceedToNext())}
        />
      )}
    </Shell>
  );
}

function QuestionCard({ question, onSubmit }) {
  const [selected, setSelected] = useState(null);

  const submit = () => {
    if (selected === null) return;
    if (question.type === 'mcq') {
      onSubmit({ selectedOptionId: selected });
    } else {
      onSubmit({ selectedAnswer: selected });
    }
  };

  return (
    <div className="card p-6 sm:p-8">
      <span className="badge-brand mb-3">
        {question.type === 'mcq' ? 'QCM' : 'Vrai / Faux'}
      </span>
      <p className="text-lg sm:text-xl font-medium text-ink-800 mb-6 leading-snug">
        {question.text}
      </p>

      {question.type === 'mcq' && (
        <div className="space-y-2 mb-6">
          {question.options.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setSelected(opt.id)}
              className={`w-full text-left border-2 rounded-md px-4 py-3 transition flex items-center gap-3 ${
                selected === opt.id
                  ? 'border-brand-500 bg-brand-50 text-ink-800'
                  : 'border-ink-200 hover:border-ink-300 hover:bg-ink-50'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold uppercase shrink-0 ${
                  selected === opt.id
                    ? 'bg-brand-500 text-white'
                    : 'bg-ink-100 text-ink-500'
                }`}
              >
                {opt.id}
              </span>
              <span>{opt.text}</span>
            </button>
          ))}
        </div>
      )}

      {question.type === 'true_false' && (
        <div className="grid grid-cols-2 gap-3 mb-6">
          {[
            { label: 'Vrai', value: true },
            { label: 'Faux', value: false },
          ].map((o) => (
            <button
              key={String(o.value)}
              onClick={() => setSelected(o.value)}
              className={`border-2 rounded-md px-4 py-4 font-medium transition ${
                selected === o.value
                  ? 'border-brand-500 bg-brand-50 text-ink-800'
                  : 'border-ink-200 hover:border-ink-300'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      <button onClick={submit} disabled={selected === null} className="btn-primary">
        Valider
      </button>
    </div>
  );
}

function FeedbackCard({ feedback, question, onNext }) {
  return (
    <div className="card overflow-hidden">
      <div
        className={`p-5 text-white ${
          feedback.isCorrect
            ? 'bg-gradient-to-r from-success-500 to-success-600'
            : 'bg-gradient-to-r from-danger-500 to-danger-600'
        }`}
      >
        <p className="text-lg font-bold">
          {feedback.isCorrect ? '✓ Bonne réponse !' : '✗ Mauvaise réponse'}
        </p>
      </div>
      <div className="p-6">
        {!feedback.isCorrect && (
          <p className="text-sm text-ink-700 mb-3">
            <span className="font-medium">Bonne réponse :</span>{' '}
            {question.type === 'mcq'
              ? question.options.find((o) => o.id === feedback.correctOptionId)
                  ?.text || feedback.correctOptionId
              : feedback.correctAnswer
              ? 'Vrai'
              : 'Faux'}
          </p>
        )}

        {feedback.explanation && (
          <div className="bg-ink-50 border border-ink-100 rounded-md p-3 text-sm text-ink-700 mb-4">
            {feedback.explanation}
          </div>
        )}

        <button onClick={onNext} className="btn-primary">
          Question suivante
        </button>
      </div>
    </div>
  );
}

function ResultsView({ score, session, results, onFetchResults, onBack }) {
  const hasFetched = useRef(false);
  useEffect(() => {
    if (!hasFetched.current && session.sessionId) {
      onFetchResults();
      hasFetched.current = true;
    }
  }, [onFetchResults, session.sessionId]);

  const passed = score >= 70;

  return (
    <Shell>
      <div className="card overflow-hidden mb-6">
        <div
          className={`p-8 text-white text-center ${
            passed
              ? 'bg-gradient-to-br from-success-500 to-success-700'
              : 'bg-gradient-to-br from-danger-500 to-danger-700'
          }`}
        >
          <p className="text-6xl font-bold mb-2">{score}%</p>
          <p className="text-lg font-medium">
            {passed ? 'Quiz réussi !' : 'Quiz non réussi'}
          </p>
          <p className="text-sm text-white/80 mt-1">
            {session.correctAnswers} / {session.totalQuestions} bonnes réponses
          </p>
          {!passed && (
            <p className="text-xs text-white/70 mt-2">
              Score minimum requis : 70%
            </p>
          )}
        </div>
      </div>

      {results?.answers && (
        <div className="card p-6 mb-6">
          <h3 className="text-base font-semibold text-ink-800 mb-4">
            Détail des réponses
          </h3>
          <ul className="space-y-3">
            {results.answers.map((a, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm">
                <span
                  className={`shrink-0 mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                    a.isCorrect ? 'bg-success-500' : 'bg-danger-500'
                  }`}
                >
                  {a.isCorrect ? '✓' : '✗'}
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-ink-800">{a.question.text}</p>
                  {!a.isCorrect && a.question.explanation && (
                    <p className="text-xs text-ink-500 mt-1 italic">
                      {a.question.explanation}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button onClick={onBack} className="btn-primary">
        Retour à la bibliothèque
      </button>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="min-h-screen p-4 sm:p-6 bg-ink-50">
      <div className="max-w-2xl mx-auto pt-6">{children}</div>
    </div>
  );
}
