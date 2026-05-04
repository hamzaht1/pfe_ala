import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchAdminAnalytics = createAsyncThunk(
  'analytics/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/admin/analytics');
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  data: null,
  status: 'idle',
  error: null,
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminAnalytics.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAdminAnalytics.fulfilled, (state, action) => {
        state.status = 'ok';
        state.data = action.payload;
      })
      .addCase(fetchAdminAnalytics.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload?.message || 'Erreur analytics';
      });
  },
});

export default analyticsSlice.reducer;

export const selectAnalytics = (s) => s.analytics.data;
export const selectAnalyticsStatus = (s) => s.analytics.status;
export const selectAnalyticsError = (s) => s.analytics.error;
