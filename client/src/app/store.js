import { configureStore } from '@reduxjs/toolkit';

import authReducer from '../features/auth/authSlice.js';
import contentReducer from '../features/content/contentSlice.js';
import healthReducer from '../features/health/healthSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    content: contentReducer,
    health: healthReducer,
  },
});
