import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const testLlm = createAsyncThunk(
  'llm/test',
  async ({ prompt, provider, useCache }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/llm/test', {
        prompt,
        provider,
        useCache,
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  status: 'idle', // idle | loading | ok | error
  result: null,
  history: [], // garde les 5 derniers pour comparer cache hit/miss
  error: null,
};

const llmSlice = createSlice({
  name: 'llm',
  initialState,
  reducers: {
    clearLlm: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(testLlm.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(testLlm.fulfilled, (state, action) => {
        state.status = 'ok';
        state.result = action.payload;
        state.history = [action.payload, ...state.history].slice(0, 5);
      })
      .addCase(testLlm.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload;
      });
  },
});

export const { clearLlm } = llmSlice.actions;
export default llmSlice.reducer;

export const selectLlmStatus = (s) => s.llm.status;
export const selectLlmResult = (s) => s.llm.result;
export const selectLlmHistory = (s) => s.llm.history;
export const selectLlmError = (s) => s.llm.error;
