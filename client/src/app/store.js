import { configureStore } from '@reduxjs/toolkit';

import authReducer from '../features/auth/authSlice.js';
import healthReducer from '../features/health/healthSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    health: healthReducer,
  },
});
