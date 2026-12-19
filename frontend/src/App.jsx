import { Suspense, lazy, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Sidebar from './components/Sidebar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoadingSpinner from './components/LoadingSpinner.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Resume = lazy(() => import('./pages/Resume.jsx'));
const ResumeAnalysis = lazy(() => import('./pages/ResumeAnalysis.jsx'));
const JobMatcher = lazy(() => import('./pages/JobMatcher.jsx'));
const InterviewSetup = lazy(() => import('./pages/InterviewSetup.jsx'));
const InterviewRoom = lazy(() => import('./pages/InterviewRoom.jsx'));
const VoiceInterviewRoom = lazy(() => import('./pages/VoiceInterviewRoom.jsx'));
const InterviewFeedback = lazy(() => import('./pages/InterviewFeedback.jsx'));
const InterviewReport = lazy(() => import('./pages/InterviewReport.jsx'));
const InterviewHistory = lazy(() => import('./pages/InterviewHistory.jsx'));
const PerformanceAnalytics = lazy(() => import('./pages/PerformanceAnalytics.jsx'));
const LearningRoadmap = lazy(() => import('./pages/LearningRoadmap.jsx'));
const SettingsPage = lazy(() => import('./pages/Settings.jsx'));

function AppShell({ children }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar onOpenSidebar={() => setMobileSidebarOpen(true)} />
      <div className="flex">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Protected SaaS Dashboard Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell>
              <Dashboard />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <AppShell>
              <Profile />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/resume"
        element={
          <ProtectedRoute>
            <AppShell>
              <Resume />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/resume-analysis"
        element={
          <ProtectedRoute>
            <AppShell>
              <ResumeAnalysis />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/job-matcher"
        element={
          <ProtectedRoute>
            <AppShell>
              <JobMatcher />
            </AppShell>
          </ProtectedRoute>
        }
      />

      {/* Phase 4, 5 & 6: Mock Interview Engine, Evaluation & Voice Room */}
      <Route
        path="/interview/setup"
        element={
          <ProtectedRoute>
            <AppShell>
              <InterviewSetup />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/interview/:id"
        element={
          <ProtectedRoute>
            <AppShell>
              <InterviewRoom />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/interview/:id/voice"
        element={
          <ProtectedRoute>
            <AppShell>
              <VoiceInterviewRoom />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/interview/:id/feedback"
        element={
          <ProtectedRoute>
            <AppShell>
              <InterviewFeedback />
            </AppShell>
          </ProtectedRoute>
        }
      />

      {/* Phase 7: Reports, History, Analytics & Learning Roadmap */}
      <Route
        path="/interview/:id/report"
        element={
          <ProtectedRoute>
            <AppShell>
              <InterviewReport />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <AppShell>
              <InterviewHistory />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <AppShell>
              <PerformanceAnalytics />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/roadmap"
        element={
          <ProtectedRoute>
            <AppShell>
              <LearningRoadmap />
            </AppShell>
          </ProtectedRoute>
        }
      />

      {/* Settings */}
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <AppShell>
              <SettingsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      {/* Legacy & Fallback Redirects */}
      <Route path="/mock-interview" element={<Navigate to="/interview/setup" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
