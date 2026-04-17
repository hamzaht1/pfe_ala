import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchDueReviews = createAsyncThunk(
  'reviews/fetchDue',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/reviews/due');
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  due: [],
  total: 0,
  status: 'idle',
};

const reviewsSlice = createSlice({
  name: 'reviews',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDueReviews.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchDueReviews.fulfilled, (state, action) => {
        state.status = 'ok';
        state.due = action.payload.reviews;
        state.total = action.payload.total;
      })
      .addCase(fetchDueReviews.rejected, (state) => {
        state.status = 'error';
      });
  },
});

export default reviewsSlice.reducer;

export const selectDueReviews = (s) => s.reviews.due;
export const selectDueTotal = (s) => s.reviews.total;
