import React, { useState } from 'react';
import { RefreshCw, Plus, Trash2, Check, X } from 'lucide-react';
import { API_URL } from '../services/api';
import { useApp } from '../components/AppContext';
import { useToast } from '../components/ToastContext';

const Row = ({ title, desc, control }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 20,
      padding: '18px 0',
      borderBottom: '1px solid var(--line)',
      flexWrap: 'wrap',
    }}
  >
    <div style={{ minWidth: 200, flex: 1 }}>
      <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink)', marginBottom: 2 }}>{title}</div>
      <div style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>{desc}</div>
    </div>
    <div style={{ flexShrink: 0 }}>{control}</div>
  </div>
);

function blankCenter() {
  return {
    id: `center-${Date.now()}`,
    name: '',
    shortCode: 'DC',
    tagline: 'DIAGNOSTIC & IMAGING CENTER',
    slogan: '',
    phone1: '',
    phone2: '',
    email: '',
    addressLine1: '',
    addressLine2: '',
    primaryColor: '#1E3A5F',
    accentColor: '#14594F',
    stripColor: '#1E3A5F',
    servicesLine: 'MRI | CT Scan | Ultrasound | Digital X-Ray | Pathology',
    disclaimer:
      'N.B. This is only a professional opinion and not the final diagnosis. Please correlate clinical findings with scan findings.',
    legalNotice: 'THIS REPORT IS NOT VALID FOR MEDICO LEGAL PURPOSES',
    pcpndtEnglish: 'Sex determination & sex selective abortion is prohibited & punishable offense.',
    pcpndtHindi: '',
    showPcpndt: true,
    doctors: [
      { name: 'DR. CONSULTANT NAME', signature: 'Consultant', font: '"Caveat", cursive', credentials: 'M.D. (Radiology)' },
    ],
  };
}

const Settings = () => {
  const {
    health,
    reports,
    settings,
    updateSettings,
    centers,
    activeCenter,
    saveCenter,
    deleteCenter,
    refreshHealth,
    refreshReports,
  } = useApp();
  const { addToast } = useToast();
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [editingCenter, setEditingCenter] = useState(null);

  const handleClearHistory = async () => {
    setClearing(true);
    try {
      await Promise.all(
        reports.map((r) => fetch(`${API_URL}/reports/${r._id}`, { method: 'DELETE' }).catch(() => null))
      );
      await refreshReports();
      setConfirmClear(false);
      addToast('Report history cleared.', 'success');
    } finally {
      setClearing(false);
    }
  };

  const handleSaveCenterForm = (e) => {
    e.preventDefault();
    if (!editingCenter?.name?.trim()) {
      addToast('Enter a diagnostic center name.', 'error');
      return;
    }
    saveCenter({
      ...editingCenter,
      name: editingCenter.name.trim(),
      shortCode: (editingCenter.shortCode || editingCenter.name.slice(0, 2)).toUpperCase(),
    });
    setEditingCenter(null);
    addToast(`Saved "${editingCenter.name.trim()}" letterhead.`, 'success');
  };

  const updateDoctor = (idx, field, val) => {
    setEditingCenter((prev) => {
      const nextDocs = [...(prev.doctors || [])];
      nextDocs[idx] = { ...nextDocs[idx], [field]: val };
      return { ...prev, doctors: nextDocs };
    });
  };

  return (
    <div className="animate-fade-in" style={{ padding: '40px clamp(20px, 4vw, 56px) 64px', maxWidth: 780, width: '100%' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>Settings</h1>
      <p style={{ fontSize: 14.5, color: 'var(--ink-muted)', marginBottom: 30 }}>
        Configure diagnostic center letterheads, reporting defaults, and privacy.
      </p>

      {/* Section 1: Diagnostic Centers & A4 Letterhead */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>Diagnostic centers</h2>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setEditingCenter(blankCenter())}
        >
          <Plus size={14} /> Add center
        </button>
      </div>
      <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginBottom: 14 }}>
        Each center gets its own A4 report header, colors, contact details, services footer, and signatory doctors.
      </p>

      <div style={{ borderTop: '1px solid var(--line)', marginBottom: 34 }}>
        {centers.map((c) => {
          const isActive = c.id === activeCenter.id;
          return (
            <div
              key={c.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                padding: '14px 0',
                borderBottom: '1px solid var(--line)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    border: `2px double ${c.primaryColor || '#3B1E54'}`,
                    color: c.primaryColor || '#3B1E54',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {(c.shortCode || 'DC').slice(0, 2)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink)' }}>{c.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    {c.tagline || 'Diagnostic Center'} · {c.doctors?.length || 0} signatory doctors
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {isActive ? (
                  <span className="status-badge ready">
                    <Check size={12} /> Active
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      updateSettings({ activeCenterId: c.id });
                      addToast(`Switched active center to ${c.name}.`, 'info');
                    }}
                  >
                    Use center
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingCenter(JSON.parse(JSON.stringify(c)))}
                >
                  Edit letterhead
                </button>
                {centers.length > 1 && (
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30, color: 'var(--brick)' }}
                    onClick={() => {
                      deleteCenter(c.id);
                      addToast(`Removed ${c.name}.`, 'info');
                    }}
                    title="Delete center"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Section 2: Reporting */}
      <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>Reporting</h2>
      <div style={{ marginBottom: 34 }}>
        <Row
          title="Report style"
          desc="How detailed structured findings are written"
          control={
            <select
              className="input"
              style={{ width: 150, padding: '7px 10px', fontSize: 13.5 }}
              value={settings.reportStyle}
              onChange={(e) => updateSettings({ reportStyle: e.target.value })}
            >
              <option value="concise">Concise</option>
              <option value="balanced">Balanced</option>
              <option value="detailed">Detailed</option>
            </select>
          }
        />

        <Row
          title="Dictation language"
          desc="Used for browser voice transcription"
          control={
            <select
              className="input"
              style={{ width: 150, padding: '7px 10px', fontSize: 13.5 }}
              value={settings.dictationLang}
              onChange={(e) => updateSettings({ dictationLang: e.target.value })}
            >
              <option value="en-US">English (US)</option>
              <option value="en-IN">English (India)</option>
              <option value="en-GB">English (UK)</option>
            </select>
          }
        />

        <Row
          title="Highlight impressions in summary"
          desc="Mark key lines in the left AI summary pane only — the A4 report itself stays clean and print-exact"
          control={
            <button
              type="button"
              role="switch"
              aria-checked={settings.highlightSummary}
              className={`toggle-switch ${settings.highlightSummary ? 'on' : ''}`}
              onClick={() => updateSettings({ highlightSummary: !settings.highlightSummary })}
            />
          }
        />
      </div>

      {/* Section 3: AI Engine */}
      <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>AI Engine</h2>
      <div style={{ marginBottom: 34 }}>
        <Row
          title="Groq connection"
          desc={
            health.status === 'online'
              ? `Connected to ${health.primary_model} (${health.latencyMs ?? '—'} ms)`
              : 'Backend server is currently unreachable'
          }
          control={
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className={`status-badge ${health.status === 'online' ? 'ready' : 'error'}`}>
                <span className={`status-dot ${health.status}`} />
                {health.status === 'online' ? 'Ready' : 'Offline'}
              </span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => {
                  refreshHealth();
                  addToast('Refreshed connection status.', 'info', 2000);
                }}
                title="Refresh status"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          }
        />
      </div>

      {/* Section 4: Privacy & Storage */}
      <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>Privacy &amp; storage</h2>
      <div>
        <Row
          title="Save report history"
          desc="Keep drafted reports in the sidebar so you can reopen them"
          control={
            <button
              type="button"
              role="switch"
              aria-checked={settings.saveHistory}
              className={`toggle-switch ${settings.saveHistory ? 'on' : ''}`}
              onClick={() => updateSettings({ saveHistory: !settings.saveHistory })}
            />
          }
        />

        <Row
          title="Workspace storage"
          desc={
            health.mode === 'mongodb'
              ? 'MongoDB + GridFS cloud storage is active'
              : 'Local in-memory storage (resets when backend restarts)'
          }
          control={<span className="status-badge neutral">{health.mode === 'mongodb' ? 'Cloud DB' : 'Local'}</span>}
        />

        <Row
          title="Delete all reports"
          desc="Removes generated reports from your current session history"
          control={
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={reports.length === 0 || health.mode === 'mongodb'}
              onClick={() => setConfirmClear(true)}
            >
              Delete data
            </button>
          }
        />
      </div>

      {/* Edit / Add Diagnostic Center Modal */}
      {editingCenter && (
        <div className="modal-overlay" onClick={() => setEditingCenter(null)}>
          <div className="modal-card" style={{ maxWidth: 640, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>
                {centers.some((c) => c.id === editingCenter.id) ? 'Edit center letterhead' : 'Add diagnostic center'}
              </h3>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30, border: 'none' }} onClick={() => setEditingCenter(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveCenterForm} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Center name</label>
                  <input
                    className="input"
                    value={editingCenter.name}
                    onChange={(e) => setEditingCenter({ ...editingCenter, name: e.target.value })}
                    placeholder="e.g. City Imaging Center"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Logo initials</label>
                  <input
                    className="input"
                    maxLength={3}
                    value={editingCenter.shortCode}
                    onChange={(e) => setEditingCenter({ ...editingCenter, shortCode: e.target.value })}
                    placeholder="CI"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Tagline</label>
                  <input
                    className="input"
                    value={editingCenter.tagline}
                    onChange={(e) => setEditingCenter({ ...editingCenter, tagline: e.target.value })}
                    placeholder="RADIOLOGY | PATHOLOGY"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Slogan badge</label>
                  <input
                    className="input"
                    value={editingCenter.slogan}
                    onChange={(e) => setEditingCenter({ ...editingCenter, slogan: e.target.value })}
                    placeholder="Accurate Diagnostics"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Phone 1</label>
                  <input className="input" value={editingCenter.phone1} onChange={(e) => setEditingCenter({ ...editingCenter, phone1: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Phone 2</label>
                  <input className="input" value={editingCenter.phone2} onChange={(e) => setEditingCenter({ ...editingCenter, phone2: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Email</label>
                  <input className="input" value={editingCenter.email} onChange={(e) => setEditingCenter({ ...editingCenter, email: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Address line 1</label>
                  <input className="input" value={editingCenter.addressLine1} onChange={(e) => setEditingCenter({ ...editingCenter, addressLine1: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Address line 2</label>
                  <input className="input" value={editingCenter.addressLine2} onChange={(e) => setEditingCenter({ ...editingCenter, addressLine2: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Brand color</label>
                  <input type="color" className="input" style={{ padding: 4, height: 38 }} value={editingCenter.primaryColor} onChange={(e) => setEditingCenter({ ...editingCenter, primaryColor: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Badge color</label>
                  <input type="color" className="input" style={{ padding: 4, height: 38 }} value={editingCenter.accentColor} onChange={(e) => setEditingCenter({ ...editingCenter, accentColor: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Footer strip</label>
                  <input type="color" className="input" style={{ padding: 4, height: 38 }} value={editingCenter.stripColor} onChange={(e) => setEditingCenter({ ...editingCenter, stripColor: e.target.value })} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>Services footer line</label>
                <textarea className="input" rows={2} value={editingCenter.servicesLine} onChange={(e) => setEditingCenter({ ...editingCenter, servicesLine: e.target.value })} />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>Signatory doctors (up to 3)</span>
                  {(editingCenter.doctors?.length || 0) < 3 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px', fontSize: 12 }}
                      onClick={() =>
                        setEditingCenter({
                          ...editingCenter,
                          doctors: [
                            ...(editingCenter.doctors || []),
                            { name: '', signature: '', font: '"Caveat", cursive', credentials: 'M.D. (Radiology)' },
                          ],
                        })
                      }
                    >
                      <Plus size={12} /> Add doctor
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(editingCenter.doctors || []).map((doc, idx) => (
                    <div key={idx} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--line)', background: 'var(--mist)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input className="input" style={{ padding: '6px 9px', fontSize: 13 }} placeholder="DR. FULL NAME" value={doc.name} onChange={(e) => updateDoctor(idx, 'name', e.target.value)} />
                        <input className="input" style={{ padding: '6px 9px', fontSize: 13 }} placeholder="Signature text" value={doc.signature} onChange={(e) => updateDoctor(idx, 'signature', e.target.value)} />
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 32, height: 32, color: 'var(--brick)' }}
                          onClick={() =>
                            setEditingCenter({
                              ...editingCenter,
                              doctors: editingCenter.doctors.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <input className="input" style={{ padding: '6px 9px', fontSize: 12.5 }} placeholder="Degrees & role" value={doc.credentials} onChange={(e) => updateDoctor(idx, 'credentials', e.target.value)} />
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingCenter(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save center
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmClear && (
        <div className="modal-overlay" onClick={() => setConfirmClear(false)}>
          <div className="modal-card" style={{ maxWidth: 400, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>Clear report history?</h3>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 20 }}>
              This deletes {reports.length} drafted report{reports.length === 1 ? '' : 's'} from memory.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClear(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleClearHistory} disabled={clearing}>
                {clearing ? 'Clearing…' : 'Delete data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
