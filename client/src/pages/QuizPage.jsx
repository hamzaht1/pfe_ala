import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';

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

export default function QuizPage() {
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

  useEffect(() => {
    dispatch(resetQuiz());
    dispatch(startQuiz({ moduleId }));
    return () => dispatch(resetQuiz());
  }, [dispatch, moduleId]);

  if (status === 'loading' && !question) {
    return <Shell><p className="text-slate-500">Chargement du quiz…</p></Shell>;
  }
  if (status === 'error') {
    return (
      <Shell>
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">
          <p className="font-medium">Erreur</p>
          <p className="text-sm">{error?.message || 'Impossible de démarrer le quiz'}</p>
        </div>
        <Link to="/library" className="text-sm text-brand-600 hover:underline mt-4 block">
          Retour bibliothèque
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
      {/* Progress */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-slate-500">
          Question {session.currentIndex + 1} / {session.totalQuestions}
        </p>
        <p className="text-sm text-slate-500">
          {session.correctAnswers} bonne{session.correctAnswers > 1 ? 's' : ''}
        </p>
      </div>
      <div className="w-full bg-slate-200 rounded-full h-2 mb-6">
        <div
          className="bg-brand-500 h-2 rounded-full transition-all"
          style={{
            width: `${((session.currentIndex + (feedback ? 1 : 0)) / session.totalQuestions) * 100}%`,
          }}
        />
      </div>

      {/* Question */}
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

      {/* Feedback */}
      {status === 'feedback' && feedback && (
        <FeedbackCard feedback={feedback} question={question} onNext={() => dispatch(proceedToNext())} />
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
    <div className="bg-white rounded-xl shadow-sm p-6">
      <p className="text-xs text-slate-400 mb-1 uppercase">
        {question.type === 'mcq' ? 'QCM' : 'Vrai / Faux'}
      </p>
      <p className="text-lg font-medium text-slate-800 mb-6">{question.text}</p>

      {question.type === 'mcq' && (
        <div className="space-y-2 mb-6">
          {question.options.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setSelected(opt.id)}
              className={`w-full text-left border rounded-lg px-4 py-3 transition ${
                selected === opt.id
                  ? 'border-brand-500 bg-brand-50 text-brand-800'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className="font-medium mr-2 text-sm text-slate-400 uppercase">
                {opt.id}.
              </span>
              {opt.text}
            </button>
          ))}
        </div>
      )}

      {question.type === 'true_false' && (
        <div className="flex gap-3 mb-6">
          {[
            { label: 'Vrai', value: true },
            { label: 'Faux', value: false },
          ].map((o) => (
            <button
              key={String(o.value)}
              onClick={() => setSelected(o.value)}
              className={`flex-1 border rounded-lg px-4 py-3 font-medium transition ${
                selected === o.value
                  ? 'border-brand-500 bg-brand-50 text-brand-800'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      <button
        onClick={submit}
        disabled={selected === null}
        className="bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-medium py-2 px-6 rounded-lg"
      >
        Valider
      </button>
    </div>
  );
}

function FeedbackCard({ feedback, question, onNext }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <div
        className={`text-lg font-bold mb-3 ${
          feedback.isCorrect ? 'text-green-600' : 'text-red-600'
        }`}
      >
        {feedback.isCorrect ? 'Bonne réponse !' : 'Mauvaise réponse'}
      </div>

      {!feedback.isCorrect && (
        <p className="text-sm text-slate-700 mb-2">
          Bonne réponse :{' '}
          {question.type === 'mcq'
            ? question.options.find((o) => o.id === feedback.correctOptionId)?.text ||
              feedback.correctOptionId
            : feedback.correctAnswer
              ? 'Vrai'
              : 'Faux'}
        </p>
      )}

      {feedback.explanation && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm text-slate-700 mb-4">
          {feedback.explanation}
        </div>
      )}

      <button
        onClick={onNext}
        className="bg-brand-600 hover:bg-brand-700 text-white font-medium py-2 px-6 rounded-lg"
      >
        Question suivante
      </button>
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
      <div className="bg-white rounded-xl shadow-sm p-8 text-center mb-6">
        <div
          className={`text-5xl font-bold mb-2 ${
            passed ? 'text-green-600' : 'text-red-600'
          }`}
        >
          {score}%
        </div>
        <p className="text-lg font-medium text-slate-700">
          {passed ? 'Quiz réussi !' : 'Quiz non réussi'}
        </p>
        <p className="text-sm text-slate-500 mt-1">
          {session.correctAnswers} / {session.totalQuestions} bonnes réponses
        </p>
        {!passed && (
          <p className="text-xs text-slate-400 mt-2">
            Score minimum requis : 70%
          </p>
        )}
      </div>

      {/* Détail */}
      {results?.answers && (
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">Détail des réponses</h3>
          <ul className="space-y-3">
            {results.answers.map((a, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm">
                <span
                  className={`shrink-0 mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                    a.isCorrect ? 'bg-green-500' : 'bg-red-500'
                  }`}
                >
                  {a.isCorrect ? '✓' : '✗'}
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">{a.question.text}</p>
                  {!a.isCorrect && a.question.explanation && (
                    <p className="text-xs text-slate-500 mt-1 italic">
                      {a.question.explanation}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        onClick={onBack}
        className="bg-brand-600 hover:bg-brand-700 text-white font-medium py-2 px-6 rounded-lg"
      >
        Retour à la bibliothèque
      </button>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="min-h-screen p-6">
      <div className="max-w-2xl mx-auto">{children}</div>
    </div>
  );
}
