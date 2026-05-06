import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

import adminRouter from './routes/admin.routes.js';
import authRouter from './routes/auth.routes.js';
import chatRouter from './routes/chat.routes.js';
import contentRouter from './routes/content.routes.js';
import courseRouter from './routes/course.routes.js';
import healthRouter from './routes/health.routes.js';
import insightsRouter from './routes/insights.routes.js';
import llmRouter from './routes/llm.routes.js';
import moduleFlatRouter, { nestedRouter as moduleNestedRouter } from './routes/module.routes.js';
import notificationRouter from './routes/notification.routes.js';
import quizRouter from './routes/quiz.routes.js';
import progressRouter from './routes/progress.routes.js';
import recommendationRouter from './routes/recommendation.routes.js';
import reviewRouter from './routes/review.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { globalLimiter } from './middleware/rateLimits.js';

const app = express();

// Sécurité + parsing
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'img-src': ["'self'", 'data:', 'https://res.cloudinary.com'],
        'media-src': ["'self'", 'data:', 'https://res.cloudinary.com'],
        'connect-src': ["'self'", 'https://res.cloudinary.com'],
        'script-src': ["'self'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.disable('x-powered-by');
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Health endpoints exempts de tout limiter (sondes Railway).
app.use('/api/health', healthRouter);

// Filet global pour le reste de l'API (skip en dev).
app.use('/api', globalLimiter);

// Auth a son propre limiter strict défini dans auth.routes.js.
app.use('/api/auth', authRouter);

// Les routers attachent eux-mêmes leurs limiters spécifiques (aiLimiter
// pour /llm + /recommendations, pollingLimiter pour /notifications).
app.use('/api/llm', llmRouter);
app.use('/api', recommendationRouter);
app.use('/api', notificationRouter);

// Routes standards.
app.use('/api/content', contentRouter);
app.use('/api/courses', courseRouter);
app.use('/api/courses/:courseId/modules', moduleNestedRouter);
app.use('/api/modules', moduleFlatRouter);
app.use('/api', quizRouter);
app.use('/api', reviewRouter);
app.use('/api', progressRouter);
app.use('/api', adminRouter);
app.use('/api', insightsRouter);
app.use('/api', chatRouter);

// Erreurs
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
