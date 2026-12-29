import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './components/ToastContext';
import AuthGate from './components/AuthGate';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import Reports from './pages/Reports';
import ReportStudio from './pages/ReportStudio';
import TemplateManager from './pages/TemplateManager';
import Formats from './pages/Formats';
import Insights from './pages/Insights';
import Register from './pages/Register';
import Settings from './pages/Settings';
import SharedReport from './pages/SharedReport';
import VerifyReport from './pages/VerifyReport';

const MainLayout = ({ children }) => (
  <div className="app-shell">
    <Sidebar />
    <main className="app-main">{children}</main>
  </div>
);

/** Everything that needs a login. */
const Workspace = () => (
  <AuthGate>
    <Routes>
      <Route path="/" element={<MainLayout><Home /></MainLayout>} />
      <Route path="/register" element={<MainLayout><Register /></MainLayout>} />
      <Route path="/insights" element={<MainLayout><Insights /></MainLayout>} />
      <Route path="/reports" element={<MainLayout><Reports /></MainLayout>} />
      <Route path="/studio" element={<MainLayout><ReportStudio /></MainLayout>} />
      <Route path="/create-report" element={<Navigate to="/studio" replace />} />
      <Route path="/templates" element={<MainLayout><TemplateManager /></MainLayout>} />
      <Route path="/formats" element={<MainLayout><Formats /></MainLayout>} />
      <Route path="/settings" element={<MainLayout><Settings /></MainLayout>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </AuthGate>
);

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <Router>
          <Routes>
            {/* Public pages, for patients and anyone checking a printed report */}
            <Route path="/verify/:code?" element={<VerifyReport />} />
            <Route path="/r/:token" element={<SharedReport />} />
            <Route path="*" element={<Workspace />} />
          </Routes>
        </Router>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
