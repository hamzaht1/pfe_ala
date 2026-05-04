import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchReadiness = createAsyncThunk(
  'readiness/fetch',
  async ({ courseId, refresh = false }, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/recommendations/readiness/${courseId}`, {
        params: { refresh: refresh ? 1 : 0 },
      });
      return { courseId, data };
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  byCourseId: {}, // { [courseId]: { data, status, error } }
};

const readinessSlice = createSlice({
  name: 'readiness',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchReadiness.pending, (state, action) => {
        const { courseId } = action.meta.arg;
        state.byCourseId[courseId] = {
          ...(state.byCourseId[courseId] || {}),
          status: 'loading',
          error: null,
        };
      })
      .addCase(fetchReadiness.fulfilled, (state, action) => {
        const { courseId, data } = action.payload;
        state.byCourseId[courseId] = {
          data,
          status: 'ok',
          error: null,
        };
      })
      .addCase(fetchReadiness.rejected, (state, action) => {
        const { courseId } = action.meta.arg;
        state.byCourseId[courseId] = {
          ...(state.byCourseId[courseId] || {}),
          status: 'error',
          error: action.payload?.message || 'Erreur readiness',
        };
      });
  },
});

export default readinessSlice.reducer;

export const selectReadinessForCourse = (courseId) => (s) =>
  s.readiness.byCourseId[courseId] || { status: 'idle' };
