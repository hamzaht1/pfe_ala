import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const fetchConversations = createAsyncThunk(
  'chat/fetchConversations',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/chat/conversations');
      return data.conversations;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const createConversation = createAsyncThunk(
  'chat/createConversation',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/chat/conversations');
      return data.conversation;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const deleteConversation = createAsyncThunk(
  'chat/deleteConversation',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/chat/conversations/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchMessages = createAsyncThunk(
  'chat/fetchMessages',
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/chat/conversations/${id}/messages`);
      return { conversation: data.conversation, messages: data.messages };
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ conversationId, content, files = [] }, { rejectWithValue }) => {
    try {
      const formData = new FormData();
      formData.append('content', content || '');
      for (const f of files) formData.append('files', f);

      const { data } = await api.post(
        `/chat/conversations/${conversationId}/messages`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  conversations: [],
  conversationsStatus: 'idle',
  activeId: null,
  messages: [],
  messagesStatus: 'idle',
  sendStatus: 'idle',
  error: null,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveConversation: (state, action) => {
      state.activeId = action.payload;
      state.messages = [];
      state.messagesStatus = 'idle';
    },
    clearChatError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // List conversations
      .addCase(fetchConversations.pending, (state) => {
        state.conversationsStatus = 'loading';
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.conversationsStatus = 'ok';
        state.conversations = action.payload;
      })
      .addCase(fetchConversations.rejected, (state) => {
        state.conversationsStatus = 'error';
      })
      // Create
      .addCase(createConversation.fulfilled, (state, action) => {
        state.conversations = [action.payload, ...state.conversations];
        state.activeId = action.payload._id;
        state.messages = [];
      })
      // Delete
      .addCase(deleteConversation.fulfilled, (state, action) => {
        state.conversations = state.conversations.filter(
          (c) => c._id !== action.payload,
        );
        if (state.activeId === action.payload) {
          state.activeId = null;
          state.messages = [];
        }
      })
      // Fetch messages
      .addCase(fetchMessages.pending, (state) => {
        state.messagesStatus = 'loading';
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.messagesStatus = 'ok';
        state.messages = action.payload.messages;
      })
      .addCase(fetchMessages.rejected, (state) => {
        state.messagesStatus = 'error';
      })
      // Send
      .addCase(sendMessage.pending, (state) => {
        state.sendStatus = 'loading';
        state.error = null;
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.sendStatus = 'ok';
        state.messages = [
          ...state.messages,
          action.payload.userMessage,
          action.payload.assistantMessage,
        ];
        // Mettre à jour la conv côté liste
        const conv = action.payload.conversation;
        if (conv) {
          const idx = state.conversations.findIndex((c) => c._id === conv._id);
          if (idx !== -1) state.conversations[idx] = conv;
          // Reorder : conv active en haut
          state.conversations.sort(
            (a, b) =>
              new Date(b.lastMessageAt).getTime() -
              new Date(a.lastMessageAt).getTime(),
          );
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.sendStatus = 'error';
        state.error = action.payload?.message || 'Erreur envoi';
        // Si serveur a renvoyé userMessage + assistantMessage de fallback,
        // on les ajoute quand même au thread
        if (action.payload?.userMessage && action.payload?.assistantMessage) {
          state.messages = [
            ...state.messages,
            action.payload.userMessage,
            action.payload.assistantMessage,
          ];
        }
      });
  },
});

export const { setActiveConversation, clearChatError } = chatSlice.actions;
export default chatSlice.reducer;

export const selectConversations = (s) => s.chat.conversations;
export const selectConversationsStatus = (s) => s.chat.conversationsStatus;
export const selectActiveConversationId = (s) => s.chat.activeId;
export const selectMessages = (s) => s.chat.messages;
export const selectMessagesStatus = (s) => s.chat.messagesStatus;
export const selectSendStatus = (s) => s.chat.sendStatus;
export const selectChatError = (s) => s.chat.error;
