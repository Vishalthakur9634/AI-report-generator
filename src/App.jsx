import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './components/ToastContext';
import AuthGate from './components/AuthGate';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import ReportStudio from './pages/ReportStudio';
import TemplateManager from './pages/TemplateManager';
import Formats from './pages/Formats';
import Settings from './pages/Settings';

const MainLayout = ({ children }) => (
  <div className="medra-shell">
    <Sidebar />
    <main className="medra-main">{children}</main>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthGate>
          <Router>
            <Routes>
              <Route path="/" element={<MainLayout><Home /></MainLayout>} />
              <Route path="/reports" element={<MainLayout><ReportStudio /></MainLayout>} />
              <Route path="/create-report" element={<Navigate to="/reports" replace />} />
              <Route path="/templates" element={<MainLayout><TemplateManager /></MainLayout>} />
              <Route path="/formats" element={<MainLayout><Formats /></MainLayout>} />
              <Route path="/settings" element={<MainLayout><Settings /></MainLayout>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Router>
        </AuthGate>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
