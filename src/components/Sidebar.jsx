import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Home, FileText, FolderOpen, ListChecks, LogOut, Settings, Plus, X, Menu } from 'lucide-react';
import { useApp } from './AppContext';

const NAV_ITEMS = [
  { label: 'Home', path: '/', icon: Home, end: true },
  { label: 'Reports', path: '/reports', icon: FileText, end: false },
  { label: 'Templates', path: '/templates', icon: FolderOpen, end: false },
  { label: 'Normal wording', path: '/formats', icon: ListChecks, end: false },
  { label: 'Settings', path: '/settings', icon: Settings, end: false },
];

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { reports, mobileMenuOpen, setMobileMenuOpen, setPendingDraft, health, activeCenter, user, logout } = useApp();

  const close = () => setMobileMenuOpen(false);

  const activeReportId = new URLSearchParams(location.search).get('id');

  const handleNewReport = () => {
    setPendingDraft({ reset: true, ts: Date.now() });
    navigate('/reports');
    close();
  };

  return (
    <>
      {/* Mobile Header */}
      <header className="medra-mobile-bar no-print">
        <button
          type="button"
          className="icon-btn"
          style={{ border: 'none', background: 'transparent' }}
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <div
          onClick={() => navigate('/')}
          style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}
        >
          <span className="medra-logo-mark" />
          <span style={{ fontWeight: 700, fontSize: 16, letterSpacing: '-0.02em' }}>Medra</span>
        </div>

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
        className={`medra-backdrop no-print ${mobileMenuOpen ? 'open' : ''}`}
        onClick={close}
      />

      <aside className={`medra-sidebar no-print ${mobileMenuOpen ? 'open' : ''}`}>
        {/* Brand Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 6px 18px' }}>
          <div
            onClick={() => {
              navigate('/');
              close();
            }}
            style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
          >
            <span className="medra-logo-mark" />
            <span style={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.025em', color: 'var(--ink)' }}>
              Medra
            </span>
          </div>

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

        {/* + New report CTA (Exact Nira style) */}
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleNewReport}
          style={{ width: '100%', marginBottom: 16, justifyContent: 'center', padding: '9px 12px' }}
        >
          <Plus size={15} /> New report
        </button>

        {/* Primary Navigation */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV_ITEMS.map((item) => {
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
              </NavLink>
            );
          })}
        </nav>

        {/* Recent Reports */}
        <div style={{ marginTop: 26, flex: 1, overflowY: 'auto', minHeight: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-muted)', padding: '0 10px 8px' }}>
            Recent
          </div>

          {reports.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--ink-subtle)', padding: '2px 10px', lineHeight: 1.5 }}>
              Reports you generate will appear here.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {reports.slice(0, 10).map((report) => {
                const isSelected = location.pathname.startsWith('/reports') && activeReportId === report._id;
                return (
                  <button
                    key={report._id}
                    type="button"
                    className={`recent-item-btn ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      navigate(`/reports?id=${report._id}`);
                      close();
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {report.patient_name && report.patient_name !== 'N/A'
                        ? report.patient_name
                        : `${report.modality || 'USG'} report`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* User Footer */}
        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            paddingLeft: 4,
            paddingRight: 4,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: '#dce7e4',
              color: 'var(--pine)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12.5,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {(activeCenter?.shortCode || 'DC').slice(0, 2).toUpperCase()}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeCenter?.name || 'Diagnostic Center'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className={`status-dot ${health.status}`} />
              {health.status === 'offline' ? 'Server offline' : user.name}
            </div>
          </div>
          <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={logout} title="Log out" aria-label="Log out">
            <LogOut size={14} />
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
