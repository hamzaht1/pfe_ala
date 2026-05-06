import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';

import api from '../../lib/api.js';

export const generateQuiz = createAsyncThunk(
  'quiz/generate',
  async ({ moduleId, numQuestions = 10 }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(
        `/modules/${moduleId}/generate-quiz`,
        { numQuestions },
      );
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const startQuiz = createAsyncThunk(
  'quiz/start',
  async ({ moduleId, numQuestions = 10 }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/quiz/start', { moduleId, numQuestions });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const submitAnswer = createAsyncThunk(
  'quiz/answer',
  async ({ sessionId, selectedOptionId, selectedAnswer, timeSpentMs }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/quiz/${sessionId}/answer`, {
        selectedOptionId,
        selectedAnswer,
        timeSpentMs,
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchSession = createAsyncThunk(
  'quiz/fetchSession',
  async (sessionId, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/quiz/${sessionId}`);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

export const fetchResults = createAsyncThunk(
  'quiz/fetchResults',
  async (sessionId, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/quiz/${sessionId}/results`);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { message: err.message });
    }
  },
);

const initialState = {
  // Active quiz
  sessionId: null,
  currentQuestion: null,
  totalQuestions: 0,
  currentIndex: 0,
  correctAnswers: 0,
  status: 'idle', // idle | loading | playing | feedback | completed | error

  // Feedback after answer
  feedback: null,
  nextQuestion: null,

  // Results
  results: null,
  score: null,

  // Generation
  genStatus: 'idle',
  genCount: null,

  error: null,
};

const quizSlice = createSlice({
  name: 'quiz',
  initialState,
  reducers: {
    resetQuiz: () => initialState,
    proceedToNext: (state) => {
      state.currentQuestion = state.nextQuestion;
      state.nextQuestion = null;
      state.feedback = null;
      state.currentIndex += 1;
      state.status = 'playing';
    },
  },
  extraReducers: (builder) => {
    builder
      // Generate
      .addCase(generateQuiz.pending, (state) => {
        state.genStatus = 'loading';
      })
      .addCase(generateQuiz.fulfilled, (state, action) => {
        state.genStatus = 'ok';
        state.genCount = action.payload.generated;
      })
      .addCase(generateQuiz.rejected, (state, action) => {
        state.genStatus = 'error';
        state.error = action.payload;
      })
      // Start
      .addCase(startQuiz.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(startQuiz.fulfilled, (state, action) => {
        state.status = 'playing';
        state.sessionId = action.payload.session._id;
        state.totalQuestions = action.payload.session.totalQuestions;
        state.currentIndex = 0;
        state.currentQuestion = action.payload.question;
        state.correctAnswers = 0;
        state.feedback = null;
        state.results = null;
        state.score = null;
      })
      .addCase(startQuiz.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload;
      })
      // Answer
      .addCase(submitAnswer.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(submitAnswer.fulfilled, (state, action) => {
        const { feedback, session, nextQuestion } = action.payload;
        state.feedback = feedback;
        state.nextQuestion = nextQuestion;
        state.correctAnswers = session.correctAnswers;
        if (session.status === 'completed') {
          state.status = 'completed';
          state.score = session.score;
        } else {
          state.status = 'feedback';
        }
      })
      .addCase(submitAnswer.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload;
      })
      // Fetch session (resume)
      .addCase(fetchSession.fulfilled, (state, action) => {
        const { session, currentQuestion } = action.payload;
        state.sessionId = session._id;
        state.totalQuestions = session.totalQuestions;
        state.currentIndex = session.currentIndex;
        state.correctAnswers = session.correctAnswers;
        state.currentQuestion = currentQuestion;
        state.status = session.status === 'in_progress' ? 'playing' : 'completed';
        state.score = session.score;
      })
      // Results
      .addCase(fetchResults.fulfilled, (state, action) => {
        state.results = action.payload;
      });
  },
});

export const { resetQuiz, proceedToNext } = quizSlice.actions;
export default quizSlice.reducer;

export const selectQuizStatus = (s) => s.quiz.status;
export const selectCurrentQuestion = (s) => s.quiz.currentQuestion;
export const selectQuizFeedback = (s) => s.quiz.feedback;
export const selectQuizScore = (s) => s.quiz.score;
// Memoizé : sinon createSelector recalcule le shallow ref à chaque dispatch
// et React-Redux râle (Selector returned a different result for same inputs).
export const selectQuizSession = createSelector(
  [
    (s) => s.quiz.sessionId,
    (s) => s.quiz.totalQuestions,
    (s) => s.quiz.currentIndex,
    (s) => s.quiz.correctAnswers,
  ],
  (sessionId, totalQuestions, currentIndex, correctAnswers) => ({
    sessionId,
    totalQuestions,
    currentIndex,
    correctAnswers,
  }),
);
export const selectQuizResults = (s) => s.quiz.results;
export const selectQuizError = (s) => s.quiz.error;
export const selectGenStatus = (s) => s.quiz.genStatus;
export const selectGenCount = (s) => s.quiz.genCount;
