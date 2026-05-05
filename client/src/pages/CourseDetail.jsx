import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';

import api from '../lib/api.js';
import usePageTitle from '../lib/usePageTitle.js';
import ContentPlayer from '../components/ContentPlayer.jsx';
import ReadinessCard from '../components/ReadinessCard.jsx';
import Icon from '../components/layout/Icon.jsx';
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

const DOMAINE_TONE = {
  hydraulique: 'badge-info',
  electrique: 'badge-warning',
  pneumatique: 'badge-brand',
  mecanique: 'badge-neutral',
  automatisme: 'badge-success',
  securite: 'badge-danger',
};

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
      <ErrorBanner
        message={error?.message || 'Impossible de charger la formation'}
        onRetry={() => dispatch(fetchCourseBySlug(slug))}
      />
    );
  }

  if (status === 'loading' || !course) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" count={2} />
        <LoadingSkeleton variant="list" count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', to: '/dashboard' },
            { label: 'Bibliothèque', to: '/library' },
            { label: course.title },
          ]}
        />

        <header>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span className={DOMAINE_TONE[course.domaine] || 'badge-neutral'}>
              {course.domaine}
            </span>
            <span className="badge-neutral">{course.niveau}</span>
            {course.equipement && (
              <span className="text-xs text-ink-500">· {course.equipement}</span>
            )}
            {!course.isPublished && (
              <span className="badge-warning">Non publié</span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink-800 mb-2">
            {course.title}
          </h1>
          {course.description && (
            <p className="text-ink-600 max-w-3xl">{course.description}</p>
          )}
          {course.estimatedDurationMin && (
            <p className="text-xs text-ink-400 mt-2">
              {course.estimatedDurationMin} min ·{' '}
              {course.modules?.length || 0} module
              {(course.modules?.length || 0) > 1 ? 's' : ''}
            </p>
          )}
        </header>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Modules — colonne principale */}
        <div className="lg:col-span-2 space-y-4">
          {(!course.modules || course.modules.length === 0) && (
            <div className="card p-10 text-center text-ink-500">
              Cette formation n'a pas encore de modules publiés.
            </div>
          )}

          <ol className="space-y-3">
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

        {/* Sidebar : Readiness IA */}
        <aside className="lg:col-span-1">
          <div className="lg:sticky lg:top-24 space-y-4">
            {course.modules?.length > 0 && (
              <ReadinessCard courseId={course._id} />
            )}
          </div>
        </aside>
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
    <li className={`card overflow-hidden ${isLocked ? 'opacity-60' : ''}`}>
      <button
        onClick={() => !isLocked && setOpen((v) => !v)}
        disabled={isLocked}
        className={`w-full flex items-center justify-between p-5 text-left ${
          isLocked ? 'cursor-not-allowed' : 'hover:bg-ink-50'
        }`}
      >
        <div className="flex items-start gap-4 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-semibold shrink-0 ${
              isCompleted
                ? 'bg-success-100 text-success-600'
                : isLocked
                ? 'bg-ink-100 text-ink-400'
                : 'bg-brand-100 text-brand-600'
            }`}
          >
            {isCompleted ? '✓' : isLocked ? '🔒' : index + 1}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-400">
                Module {index + 1}
              </span>
              {isCompleted && progress?.bestScore != null && (
                <span className="badge-success">{progress.bestScore}%</span>
              )}
              {isLocked && (
                <span className="badge-neutral">Prérequis non validé</span>
              )}
              {module.isPublished === false && (
                <span className="badge-warning">Brouillon</span>
              )}
            </div>
            <h3 className="font-semibold text-ink-800">{module.title}</h3>
            {module.description && (
              <p className="text-sm text-ink-500 mt-0.5 line-clamp-2">
                {module.description}
              </p>
            )}
            <p className="text-xs text-ink-400 mt-1">
              {itemCount} contenu{itemCount > 1 ? 's' : ''}
              {module.estimatedDurationMin
                ? ` · ${module.estimatedDurationMin} min`
                : ''}
            </p>
          </div>
        </div>
        <span className="text-ink-400 ml-3 shrink-0">
          <Icon
            name="chevronDown"
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-5 border-t border-ink-100 pt-5">
          {module.objectives?.length > 0 && (
            <div className="bg-brand-50 border border-brand-100 rounded-md p-3 text-sm">
              <p className="font-medium text-brand-700 mb-1">
                Objectifs pédagogiques
              </p>
              <ul className="list-disc pl-5 text-brand-700/90 space-y-0.5">
                {module.objectives.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>
          )}

          {module.items?.map((content) => (
            <div key={content._id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="badge-neutral">
                  {content.type.toUpperCase()}
                </span>
                <p className="font-medium text-ink-700">{content.title}</p>
              </div>
              {content.description && (
                <p className="text-xs text-ink-500 mb-2">{content.description}</p>
              )}
              <ContentPlayer content={content} />
              {content.aiTags?.summary && (
                <p className="text-xs text-ink-500 mt-2 italic">
                  {content.aiTags.summary}
                </p>
              )}
            </div>
          ))}

          {itemCount === 0 && (
            <p className="text-sm text-ink-400 italic">
              Ce module est vide pour l'instant.
            </p>
          )}

          <div className="pt-4 border-t border-ink-100">
            <button
              type="button"
              onClick={() => navigate(`/quiz/${module._id}`)}
              className="btn-primary"
            >
              Démarrer le quiz
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
