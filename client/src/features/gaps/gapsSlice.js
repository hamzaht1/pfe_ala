import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchGapAnalysis = createAsyncThunk(
  'gaps/fetchAnalysis',
  async ({ refresh = false } = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/recommendations/gap-analysis', {
        params: { refresh: refresh ? 1 : 0 },
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchDomainMastery = createAsyncThunk(
  'gaps/fetchDomainMastery',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/insights/domain-mastery');
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  summary: '',
  weakTopics: [],
  answeredTotal: 0,
  cached: false,
  status: 'idle',
  error: null,

  // Domain mastery (radar)
  domains: [],
  domainStatus: 'idle',
  domainTotalAnswered: 0,
};

const gapsSlice = createSlice({
  name: 'gaps',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGapAnalysis.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchGapAnalysis.fulfilled, (state, action) => {
        state.status = 'ok';
        state.summary = action.payload.summary || '';
        state.weakTopics = action.payload.weakTopics || [];
        state.answeredTotal = action.payload.answeredTotal || 0;
        state.cached = !!action.payload.cached;
      })
      .addCase(fetchGapAnalysis.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload?.message || 'Erreur analyse';
      })
      .addCase(fetchDomainMastery.pending, (state) => {
        state.domainStatus = 'loading';
      })
      .addCase(fetchDomainMastery.fulfilled, (state, action) => {
        state.domainStatus = 'ok';
        state.domains = action.payload.domains || [];
        state.domainTotalAnswered = action.payload.totalAnswered || 0;
      })
      .addCase(fetchDomainMastery.rejected, (state) => {
        state.domainStatus = 'error';
      });
  },
});

export default gapsSlice.reducer;

export const selectGapsSummary = (s) => s.gaps.summary;
export const selectGapsTopics = (s) => s.gaps.weakTopics;
export const selectGapsAnsweredTotal = (s) => s.gaps.answeredTotal;
export const selectGapsStatus = (s) => s.gaps.status;
export const selectGapsCached = (s) => s.gaps.cached;
export const selectGapsError = (s) => s.gaps.error;

export const selectDomains = (s) => s.gaps.domains;
export const selectDomainStatus = (s) => s.gaps.domainStatus;
export const selectDomainTotalAnswered = (s) => s.gaps.domainTotalAnswered;
