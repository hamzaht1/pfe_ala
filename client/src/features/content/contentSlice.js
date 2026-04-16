import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

// === Thunks ===

export const uploadContent = createAsyncThunk(
  'content/upload',
  async ({ file, title, description, type, onProgress }, { rejectWithValue }) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title);
      if (description) formData.append('description', description);
      if (type) formData.append('type', type);

      const { data } = await api.post('/content', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (onProgress && e.total) {
            onProgress(Math.round((e.loaded / e.total) * 100));
          }
        },
      });
      return data.content;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchContents = createAsyncThunk(
  'content/list',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/content', { params });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const deleteContent = createAsyncThunk(
  'content/delete',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/content/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const reprocessContent = createAsyncThunk(
  'content/reprocess',
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/content/${id}/process`);
      return data.content;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

// === Slice ===

const initialState = {
  items: [],
  total: 0,
  listStatus: 'idle', // idle | loading | ok | error
  uploadStatus: 'idle', // idle | uploading | ok | error
  uploadProgress: 0,
  lastUploaded: null,
  error: null,
};

const contentSlice = createSlice({
  name: 'content',
  initialState,
  reducers: {
    setUploadProgress: (state, action) => {
      state.uploadProgress = action.payload;
    },
    resetUpload: (state) => {
      state.uploadStatus = 'idle';
      state.uploadProgress = 0;
      state.lastUploaded = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Upload
      .addCase(uploadContent.pending, (state) => {
        state.uploadStatus = 'uploading';
        state.uploadProgress = 0;
        state.error = null;
      })
      .addCase(uploadContent.fulfilled, (state, action) => {
        state.uploadStatus = 'ok';
        state.uploadProgress = 100;
        state.lastUploaded = action.payload;
        state.items = [action.payload, ...state.items];
        state.total += 1;
      })
      .addCase(uploadContent.rejected, (state, action) => {
        state.uploadStatus = 'error';
        state.error = action.payload;
      })
      // List
      .addCase(fetchContents.pending, (state) => {
        state.listStatus = 'loading';
      })
      .addCase(fetchContents.fulfilled, (state, action) => {
        state.listStatus = 'ok';
        state.items = action.payload.items;
        state.total = action.payload.total;
      })
      .addCase(fetchContents.rejected, (state, action) => {
        state.listStatus = 'error';
        state.error = action.payload;
      })
      // Delete
      .addCase(deleteContent.fulfilled, (state, action) => {
        state.items = state.items.filter((i) => i._id !== action.payload);
        state.total = Math.max(0, state.total - 1);
      })
      // Reprocess
      .addCase(reprocessContent.fulfilled, (state, action) => {
        const idx = state.items.findIndex((i) => i._id === action.payload._id);
        if (idx !== -1) state.items[idx] = action.payload;
      });
  },
});

export const { setUploadProgress, resetUpload } = contentSlice.actions;
export default contentSlice.reducer;

export const selectContents = (s) => s.content.items;
export const selectContentTotal = (s) => s.content.total;
export const selectListStatus = (s) => s.content.listStatus;
export const selectUploadStatus = (s) => s.content.uploadStatus;
export const selectUploadProgress = (s) => s.content.uploadProgress;
export const selectLastUploaded = (s) => s.content.lastUploaded;
export const selectContentError = (s) => s.content.error;

// Indique s'il faut continuer à poll (au moins un item en cours de traitement
// PDF ou transcription vidéo)
export const selectHasProcessing = (s) =>
  s.content.items.some(
    (i) =>
      ['queued', 'extracting', 'tagging', 'embedding'].includes(
        i.processing?.status,
      ) ||
      ['pending', 'processing'].includes(i.transcript?.status),
  );
