import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';

import api from '../lib/api.js';
import usePageTitle from '../lib/usePageTitle.js';
import ContentPlayer from '../components/ContentPlayer.jsx';
import ReadinessCard from '../components/ReadinessCard.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import ErrorBanner from '../components/ui/ErrorBanner.jsx';
import LoadingSkeleton from '../components/ui/LoadingSkeleton.jsx';
import {
  clearCourseDetail,
  fetchCourseBySlug,
  selectCourseDetailStatus,
  selectCoursesError,
  selectCurrentCourse,
} from '../features/courses/coursesSlice.js';

export default function CourseDetail() {
  const { slug } = useParams();
  const dispatch = useDispatch();
  const course = useSelector(selectCurrentCourse);
  const status = useSelector(selectCourseDetailStatus);
  const error = useSelector(selectCoursesError);
  usePageTitle(course?.title || 'Formation');

  const [progressMap, setProgressMap] = useState({});

  useEffect(() => {
    dispatch(fetchCourseBySlug(slug));
    return () => dispatch(clearCourseDetail());
  }, [dispatch, slug]);

  // Charger la progression de l'utilisateur sur ce course
  useEffect(() => {
    if (course?._id) {
      api
        .get(`/courses/${course._id}/progress`)
        .then(({ data }) => {
          const map = {};
          for (const p of data.progress || []) {
            map[p.moduleId] = p;
          }
          setProgressMap(map);
        })
        .catch(() => {});
    }
  }, [course?._id]);

  if (status === 'error') {
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-4xl mx-auto">
          <ErrorBanner
            message={error?.message || 'Impossible de charger la formation'}
            onRetry={() => dispatch(fetchCourseBySlug(slug))}
          />
        </div>
      </div>
    );
  }

  if (status === 'loading' || !course) {
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <LoadingSkeleton variant="text" count={2} />
          <LoadingSkeleton variant="list" count={4} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Bibliothèque', to: '/library' },
            { label: course.title },
          ]}
        />
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/library"
            className="text-sm text-slate-600 hover:underline"
          >
            &larr; Retour à la bibliothèque
          </Link>
          {!course.isPublished && (
            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
              Non publié
            </span>
          )}
        </div>

        <header className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Tag color="blue">{course.domaine}</Tag>
            <Tag color="purple">{course.niveau}</Tag>
            {course.equipement && (
              <span className="text-xs text-slate-500">· {course.equipement}</span>
            )}
          </div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2">
            {course.title}
          </h1>
          {course.description && (
            <p className="text-slate-600">{course.description}</p>
          )}
          {course.estimatedDurationMin && (
            <p className="text-xs text-slate-400 mt-2">
              Durée estimée : {course.estimatedDurationMin} min ·{' '}
              {course.modules?.length || 0} modules
            </p>
          )}
        </header>

        {/* Readiness IA */}
        {course.modules?.length > 0 && (
          <div className="mb-6">
            <ReadinessCard courseId={course._id} />
          </div>
        )}

        {/* Modules */}
        {(!course.modules || course.modules.length === 0) && (
          <div className="bg-white rounded-xl shadow-sm p-8 text-center text-slate-500">
            Cette formation n'a pas encore de modules publiés.
          </div>
        )}

        <ol className="space-y-4">
          {course.modules?.map((mod, idx) => (
            <ModuleBlock
              key={mod._id}
              module={mod}
              index={idx}
              progress={progressMap[mod._id]}
            />
          ))}
        </ol>
      </div>
    </div>
  );
}

function ModuleBlock({ module, index, progress }) {
  const navigate = useNavigate();
  const isLocked = progress?.status === 'locked';
  const isCompleted = progress?.status === 'completed';
  const [open, setOpen] = useState(index === 0 && !isLocked);
  const itemCount = module.items?.length || 0;

  return (
    <li
      className={`bg-white rounded-xl shadow-sm overflow-hidden ${
        isLocked ? 'opacity-60' : ''
      }`}
    >
      <button
        onClick={() => !isLocked && setOpen((v) => !v)}
        disabled={isLocked}
        className={`w-full flex items-center justify-between p-5 ${
          isLocked ? 'cursor-not-allowed' : 'hover:bg-slate-50'
        }`}
      >
        <div className="text-left">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400">
              {isLocked ? '🔒' : isCompleted ? '✓' : ''} Module {index + 1}
            </span>
            {isCompleted && progress?.bestScore != null && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                {progress.bestScore}%
              </span>
            )}
            {isLocked && (
              <span className="text-xs bg-slate-200 text-slate-500 px-2 py-0.5 rounded-full">
                Prérequis non validé
              </span>
            )}
            {module.isPublished === false && (
              <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                Brouillon
              </span>
            )}
          </div>
          <h3 className="font-semibold text-slate-800">{module.title}</h3>
          {module.description && (
            <p className="text-sm text-slate-500 mt-1">{module.description}</p>
          )}
          <p className="text-xs text-slate-400 mt-1">
            {itemCount} contenu{itemCount > 1 ? 's' : ''}
            {module.estimatedDurationMin
              ? ` · ${module.estimatedDurationMin} min`
              : ''}
          </p>
        </div>
        <span className="text-slate-400 text-lg">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-6">
          {module.objectives?.length > 0 && (
            <div className="bg-brand-50 border border-brand-200 rounded-lg p-3 text-sm">
              <p className="font-medium text-brand-800 mb-1">Objectifs pédagogiques</p>
              <ul className="list-disc pl-5 text-brand-700 space-y-0.5">
                {module.objectives.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>
          )}

          {module.items?.map((content) => (
            <div key={content._id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                  {content.type.toUpperCase()}
                </span>
                <p className="font-medium text-slate-700">{content.title}</p>
              </div>
              {content.description && (
                <p className="text-xs text-slate-500 mb-2">{content.description}</p>
              )}
              <ContentPlayer content={content} />
              {content.aiTags?.summary && (
                <p className="text-xs text-slate-500 mt-2 italic">
                  {content.aiTags.summary}
                </p>
              )}
            </div>
          ))}

          {itemCount === 0 && (
            <p className="text-sm text-slate-400 italic">
              Ce module est vide pour l'instant.
            </p>
          )}

          {/* Bouton Quiz */}
          <div className="mt-4 pt-4 border-t border-slate-200">
            <button
              onClick={() => navigate(`/quiz/${module._id}`)}
              className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium py-2 px-5 rounded-lg"
            >
              Démarrer le quiz
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function Tag({ children, color }) {
  const colors = {
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${colors[color]}`}>
      {children}
    </span>
  );
}
