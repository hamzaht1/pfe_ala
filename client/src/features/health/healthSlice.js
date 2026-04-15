import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

// Thunk : appel au /health du backend Node
export const fetchServerHealth = createAsyncThunk(
  'health/fetchServer',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/health');
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  status: 'idle', // idle | loading | ok | error
  payload: null,
  error: null,
};

const healthSlice = createSlice({
  name: 'health',
  initialState,
  reducers: {
    resetHealth: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchServerHealth.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchServerHealth.fulfilled, (state, action) => {
        state.status = 'ok';
        state.payload = action.payload;
      })
      .addCase(fetchServerHealth.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload || { message: 'Unknown error' };
      });
  },
});

export const { resetHealth } = healthSlice.actions;
export default healthSlice.reducer;
