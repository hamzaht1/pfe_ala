import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

// === Thunks ===

export const fetchCourses = createAsyncThunk(
  'courses/list',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/courses', { params });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchCourseBySlug = createAsyncThunk(
  'courses/getBySlug',
  async (slug, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/courses/${slug}`);
      return data.course;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const createCourse = createAsyncThunk(
  'courses/create',
  async (body, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/courses', body);
      return data.course;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const updateCourse = createAsyncThunk(
  'courses/update',
  async ({ id, body }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/courses/${id}`, body);
      return data.course;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const deleteCourse = createAsyncThunk(
  'courses/delete',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/courses/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

// Modules
export const createModule = createAsyncThunk(
  'courses/createModule',
  async ({ courseId, body }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(
        `/courses/${courseId}/modules`,
        body,
      );
      return data.module;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const updateModule = createAsyncThunk(
  'courses/updateModule',
  async ({ id, body }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/modules/${id}`, body);
      return data.module;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const deleteModule = createAsyncThunk(
  'courses/deleteModule',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/modules/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

// === Slice ===

const initialState = {
  items: [],
  total: 0,
  current: null, // course détaillé en cours de consultation
  listStatus: 'idle',
  detailStatus: 'idle',
  saveStatus: 'idle',
  error: null,
};

const coursesSlice = createSlice({
  name: 'courses',
  initialState,
  reducers: {
    clearCourseDetail: (state) => {
      state.current = null;
      state.detailStatus = 'idle';
    },
    clearCoursesError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // List
      .addCase(fetchCourses.pending, (state) => {
        state.listStatus = 'loading';
      })
      .addCase(fetchCourses.fulfilled, (state, action) => {
        state.listStatus = 'ok';
        state.items = action.payload.items;
        state.total = action.payload.total;
      })
      .addCase(fetchCourses.rejected, (state, action) => {
        state.listStatus = 'error';
        state.error = action.payload;
      })
      // Detail
      .addCase(fetchCourseBySlug.pending, (state) => {
        state.detailStatus = 'loading';
      })
      .addCase(fetchCourseBySlug.fulfilled, (state, action) => {
        state.detailStatus = 'ok';
        state.current = action.payload;
      })
      .addCase(fetchCourseBySlug.rejected, (state, action) => {
        state.detailStatus = 'error';
        state.error = action.payload;
      })
      // Create / Update
      .addCase(createCourse.pending, (state) => {
        state.saveStatus = 'loading';
      })
      .addCase(createCourse.fulfilled, (state, action) => {
        state.saveStatus = 'ok';
        state.items = [action.payload, ...state.items];
      })
      .addCase(createCourse.rejected, (state, action) => {
        state.saveStatus = 'error';
        state.error = action.payload;
      })
      .addCase(updateCourse.fulfilled, (state, action) => {
        const idx = state.items.findIndex((c) => c._id === action.payload._id);
        if (idx !== -1) state.items[idx] = action.payload;
        if (state.current?._id === action.payload._id) {
          state.current = { ...state.current, ...action.payload };
        }
      })
      // Delete
      .addCase(deleteCourse.fulfilled, (state, action) => {
        state.items = state.items.filter((c) => c._id !== action.payload);
      });
  },
});

export const { clearCourseDetail, clearCoursesError } = coursesSlice.actions;
export default coursesSlice.reducer;

export const selectCourses = (s) => s.courses.items;
export const selectCurrentCourse = (s) => s.courses.current;
export const selectCoursesListStatus = (s) => s.courses.listStatus;
export const selectCourseDetailStatus = (s) => s.courses.detailStatus;
export const selectCoursesError = (s) => s.courses.error;
