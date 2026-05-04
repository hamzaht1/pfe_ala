import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

import adminRouter from './routes/admin.routes.js';
import authRouter from './routes/auth.routes.js';
import contentRouter from './routes/content.routes.js';
import courseRouter from './routes/course.routes.js';
import healthRouter from './routes/health.routes.js';
import llmRouter from './routes/llm.routes.js';
import moduleFlatRouter, { nestedRouter as moduleNestedRouter } from './routes/module.routes.js';
import notificationRouter from './routes/notification.routes.js';
import quizRouter from './routes/quiz.routes.js';
import progressRouter from './routes/progress.routes.js';
import recommendationRouter from './routes/recommendation.routes.js';
import reviewRouter from './routes/review.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

const app = express();

// Sécurité + parsing
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Routes (préfixées /api pour matcher le proxy Vite côté client)
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/content', contentRouter);
app.use('/api/llm', llmRouter);
app.use('/api/courses', courseRouter);
app.use('/api/courses/:courseId/modules', moduleNestedRouter);
app.use('/api/modules', moduleFlatRouter);
app.use('/api', quizRouter);
app.use('/api', reviewRouter);
app.use('/api', progressRouter);
app.use('/api', recommendationRouter);
app.use('/api', notificationRouter);
app.use('/api', adminRouter);

// Erreurs
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
