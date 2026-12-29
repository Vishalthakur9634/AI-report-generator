import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { BarChart3, Home, FileText, FolderOpen, ListChecks, LogOut, Settings, Plus, UserPlus, X, Menu } from 'lucide-react';
import { useApp } from './AppContext';
import Logo from './Logo';
import { getPatientName } from '../data/reportStatus';

const NAV_ITEMS = [
  { label: 'Home', path: '/', icon: Home, end: true },
  { label: 'Register patient', path: '/register', icon: UserPlus, end: false },
  { label: 'Reports', path: '/reports', icon: FileText, end: false },
  { label: 'Insights', path: '/insights', icon: BarChart3, end: false, forDoctors: true },
  { label: 'Templates', path: '/templates', icon: FolderOpen, end: false },
  { label: 'Normal wording', path: '/formats', icon: ListChecks, end: false },
  { label: 'Settings', path: '/settings', icon: Settings, end: false },
];

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { reports, summary, canSign, mobileMenuOpen, setMobileMenuOpen, setPendingDraft, health, activeCenter, user, logout } = useApp();

  const close = () => setMobileMenuOpen(false);

  const activeReportId = new URLSearchParams(location.search).get('id');

  const handleNewReport = () => {
    setPendingDraft({ reset: true, ts: Date.now() });
    navigate('/studio');
    close();
  };

  return (
    <>
      {/* Mobile Header */}
      <header className="app-mobile-bar no-print">
        <button
          type="button"
          className="icon-btn"
          style={{ border: 'none', background: 'transparent' }}
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <button type="button" className="brand-btn" onClick={() => navigate('/')} aria-label="Aarogya home">
          <Logo size={26} fontSize={19} />
        </button>

        <button
          type="button"
          className="icon-btn"
          style={{ border: 'none', background: 'transparent' }}
          onClick={handleNewReport}
          aria-label="New report"
        >
          <Plus size={20} />
        </button>
      </header>

      <div
        className={`app-backdrop no-print ${mobileMenuOpen ? 'open' : ''}`}
        onClick={close}
      />

      <aside className={`app-sidebar no-print ${mobileMenuOpen ? 'open' : ''}`}>
        {/* Brand Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 8px 18px' }}>
          <button
            type="button"
            className="brand-btn"
            aria-label="Aarogya home"
            onClick={() => {
              navigate('/');
              close();
            }}
          >
            <Logo size={28} fontSize={20} />
          </button>

          {mobileMenuOpen && (
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30, border: 'none', background: 'transparent' }}
              onClick={close}
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* New report */}
        <button
          type="button"
          className="btn btn-new"
          onClick={handleNewReport}
        >
          <Plus size={15} /> New report
        </button>

        {/* Primary Navigation */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV_ITEMS.filter((item) => canSign || !item.forDoctors).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={close}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} strokeWidth={1.8} />
                {item.label}
                {item.path === '/reports' && canSign && summary?.review > 0 && (
                  <span className="nav-count" title="Waiting for a doctor">{summary.review}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Recent Reports */}
        <div className="sidebar-recent">
          <h2>Recent</h2>
          {reports.length === 0 && <p>Reports you generate will appear here.</p>}
          {reports.slice(0, 10).map((report) => (
            <button
              key={report._id}
              type="button"
              className={`recent-item-btn ${location.pathname === '/studio' && activeReportId === report._id ? 'active' : ''}`}
              onClick={() => {
                navigate(`/studio?id=${report._id}`);
                close();
              }}
            >
              {getPatientName(report)}
            </button>
          ))}
        </div>

        {/* User Footer */}
        <div className="sidebar-user">
          <div>
            <strong>{activeCenter?.name || 'Diagnostic Center'}</strong>
            <small>
              <span className={`status-dot ${health.status}`} />
              {health.status === 'offline' ? 'Server offline' : user.name}
            </small>
          </div>
          <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={logout} title="Log out" aria-label="Log out">
            <LogOut size={15} />
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
