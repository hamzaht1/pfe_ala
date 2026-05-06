import { Navigate, Route, Routes } from 'react-router-dom';

import Layout from './components/layout/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Admin from './pages/Admin.jsx';
import AdminAnalytics from './pages/AdminAnalytics.jsx';
import AdminCourseEdit from './pages/AdminCourseEdit.jsx';
import AdminCourses from './pages/AdminCourses.jsx';
import CourseDetail from './pages/CourseDetail.jsx';
import QuizPage from './pages/QuizPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Chat from './pages/Chat.jsx';
import HealthCheck from './pages/HealthCheck.jsx';
import Home from './pages/Home.jsx';
import Insights from './pages/Insights.jsx';
import Library from './pages/Library.jsx';
import LlmTest from './pages/LlmTest.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

export default function App() {
  return (
    <Routes>
      {/* Pages publiques */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/health" element={<HealthCheck />} />

      {/* Quiz : full-screen, sans Layout (mode focus) */}
      <Route
        path="/quiz/:moduleId"
        element={
          <ProtectedRoute>
            <QuizPage />
          </ProtectedRoute>
        }
      />

      {/* Routes authentifiées avec sidebar/topbar */}
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/library" element={<Library />} />
        <Route path="/library/:slug" element={<CourseDetail />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/chat" element={<Chat />} />

        {/* Admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <Admin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/courses"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminCourses />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/courses/:id"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminCourseEdit />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/llm"
          element={
            <ProtectedRoute roles={['admin']}>
              <LlmTest />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/analytics"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminAnalytics />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
