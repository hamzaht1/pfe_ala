import { configureStore } from '@reduxjs/toolkit';

import analyticsReducer from '../features/analytics/analyticsSlice.js';
import authReducer from '../features/auth/authSlice.js';
import chatReducer from '../features/chat/chatSlice.js';
import contentReducer from '../features/content/contentSlice.js';
import coursesReducer from '../features/courses/coursesSlice.js';
import gapsReducer from '../features/gaps/gapsSlice.js';
import healthReducer from '../features/health/healthSlice.js';
import llmReducer from '../features/llm/llmSlice.js';
import notificationsReducer from '../features/notifications/notificationsSlice.js';
import quizReducer from '../features/quiz/quizSlice.js';
import readinessReducer from '../features/readiness/readinessSlice.js';
import recommendationsReducer from '../features/recommendations/recommendationsSlice.js';
import reviewsReducer from '../features/reviews/reviewsSlice.js';

export const store = configureStore({
  reducer: {
    analytics: analyticsReducer,
    auth: authReducer,
    chat: chatReducer,
    content: contentReducer,
    courses: coursesReducer,
    gaps: gapsReducer,
    health: healthReducer,
    llm: llmReducer,
    notifications: notificationsReducer,
    quiz: quizReducer,
    readiness: readinessReducer,
    recommendations: recommendationsReducer,
    reviews: reviewsReducer,
  },
});
