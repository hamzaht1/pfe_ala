import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async ({ limit = 20 } = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/notifications', { params: { limit } });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchUnreadCount = createAsyncThunk(
  'notifications/fetchUnreadCount',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/notifications/unread-count');
      return data.unread;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const markNotificationRead = createAsyncThunk(
  'notifications/markRead',
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`);
      return data.notification;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const markAllNotificationsRead = createAsyncThunk(
  'notifications/markAllRead',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.patch('/notifications/read-all');
      return data.updated;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  items: [],
  unread: 0,
  status: 'idle',
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.status = 'ok';
        state.items = action.payload.notifications || [];
        state.unread = action.payload.unread || 0;
      })
      .addCase(fetchNotifications.rejected, (state) => {
        state.status = 'error';
      })
      .addCase(fetchUnreadCount.fulfilled, (state, action) => {
        state.unread = action.payload || 0;
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const updated = action.payload;
        const idx = state.items.findIndex((n) => n._id === updated._id);
        if (idx !== -1) state.items[idx] = updated;
        state.unread = Math.max(0, state.unread - 1);
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        const now = new Date().toISOString();
        state.items = state.items.map((n) =>
          n.readAt ? n : { ...n, readAt: now },
        );
        state.unread = 0;
      });
  },
});

export default notificationsSlice.reducer;

export const selectNotifications = (s) => s.notifications.items;
export const selectUnreadCount = (s) => s.notifications.unread;
export const selectNotificationsStatus = (s) => s.notifications.status;
