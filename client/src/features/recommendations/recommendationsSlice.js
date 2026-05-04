import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchCourseRecommendations = createAsyncThunk(
  'recommendations/fetchCourses',
  async ({ topK = 3, refresh = false } = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/recommendations/courses', {
        params: { topK, refresh: refresh ? 1 : 0 },
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  items: [],
  cached: false,
  status: 'idle',
  error: null,
};

const recommendationsSlice = createSlice({
  name: 'recommendations',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCourseRecommendations.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCourseRecommendations.fulfilled, (state, action) => {
        state.status = 'ok';
        state.items = action.payload.recommendations || [];
        state.cached = !!action.payload.cached;
      })
      .addCase(fetchCourseRecommendations.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload?.message || 'Erreur recommandations';
      });
  },
});

export default recommendationsSlice.reducer;

export const selectRecommendations = (s) => s.recommendations.items;
export const selectRecommendationsStatus = (s) => s.recommendations.status;
export const selectRecommendationsCached = (s) => s.recommendations.cached;
export const selectRecommendationsError = (s) => s.recommendations.error;
