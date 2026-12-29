import React, { useState } from 'react';
import { RefreshCw, Plus, Trash2, Check, X } from 'lucide-react';
import { useApp } from '../components/AppContext';
import CenterMembers from '../components/CenterMembers';
import DoctorDetails from '../components/DoctorDetails';
import Field from '../components/Field';
import PageHeader from '../components/PageHeader';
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
    showVerifyQr: true,
    pcpndtNumber: '',
    targetHours: 24,
    emergencyHours: 1,
    doctors: [
      { name: 'DR. CONSULTANT NAME', signature: 'Consultant', font: '"Caveat", cursive', credentials: 'M.D. (Radiology)' },
    ],
  };
}

const Settings = () => {
  const {
    health,
    settings,
    updateSettings,
    centers,
    activeCenter,
    canSign,
    saveCenter,
    deleteCenter,
    refreshHealth,
  } = useApp();
  const { addToast } = useToast();
  const [deletingCenter, setDeletingCenter] = useState(null);
  const [editingCenter, setEditingCenter] = useState(null);

  const handleSaveCenterForm = async (e) => {
    e.preventDefault();
    try {
      const saved = await saveCenter(editingCenter);
      setEditingCenter(null);
      addToast(`Saved "${saved.name}".`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteCenter = async () => {
    try {
      await deleteCenter(deletingCenter.id);
      addToast(`Deleted ${deletingCenter.name}.`, 'info');
    } catch (err) {
      addToast(err.message, 'error', 5000);
    } finally {
      setDeletingCenter(null);
    }
  };

  const updateDoctor = (idx, field, val) => {
    setEditingCenter((prev) => {
      const nextDocs = [...(prev.doctors || [])];
      nextDocs[idx] = { ...nextDocs[idx], [field]: val };
      return { ...prev, doctors: nextDocs };
    });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader title="Settings" text="Manage your diagnostic centers, their letterheads and the people who use them." />
      <div className="page-body">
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
                    {c.tagline || 'Diagnostic Center'} · {c.doctors?.length || 0} signatory {c.doctors?.length === 1 ? 'doctor' : 'doctors'}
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
                {c.role === 'admin' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingCenter(JSON.parse(JSON.stringify(c)))}
                  >
                    Edit letterhead
                  </button>
                )}
                {centers.length > 1 && c.role === 'admin' && (
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30, color: 'var(--brick)' }}
                    onClick={() => setDeletingCenter(c)}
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

      {canSign && (
        <section style={{ marginBottom: 34 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Your details as a doctor</h2>
          <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginBottom: 12 }}>Printed under every report you sign. You cannot sign without them.</p>
          <DoctorDetails />
        </section>
      )}

      <CenterMembers />

      {/* Section 2: Reporting */}
      <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>Reporting</h2>
      <div style={{ marginBottom: 34 }}>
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
              <option value="hi-IN">Hindi</option>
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
              <span className={`status-badge ${health.status === 'online' ? 'done' : 'error'}`}>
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

      {/* Edit / Add Diagnostic Center Modal */}
      {editingCenter && (
        <div className="modal-overlay" onClick={() => setEditingCenter(null)}>
          <div className="modal-card" style={{ maxWidth: 640, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>
                {editingCenter.id ? 'Edit center letterhead' : 'Add diagnostic center'}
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

              <div className="form-grid">
                <Field label="PCPNDT registration number" hint="Printed on Form F. Needed for scans of pregnant women." maxLength={60} value={editingCenter.pcpndtNumber || ''} onChange={(e) => setEditingCenter({ ...editingCenter, pcpndtNumber: e.target.value })} />
                <Field label="Sign reports within (hours)" type="number" min={1} max={168} value={editingCenter.targetHours ?? 24} onChange={(e) => setEditingCenter({ ...editingCenter, targetHours: e.target.value })} />
                <Field label="Sign emergencies within (hours)" type="number" min={1} max={168} value={editingCenter.emergencyHours ?? 1} onChange={(e) => setEditingCenter({ ...editingCenter, emergencyHours: e.target.value })} />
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

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13.5 }}>
                <input
                  type="checkbox"
                  style={{ marginTop: 3 }}
                  checked={editingCenter.showVerifyQr !== false}
                  onChange={(e) => setEditingCenter({ ...editingCenter, showVerifyQr: e.target.checked })}
                />
                <span>
                  <strong style={{ fontWeight: 600 }}>Print a QR code on signed reports</strong><br />
                  It is added below the last line, so anyone can check that the report is real.
                </span>
              </label>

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

      {deletingCenter && (
        <div className="modal-overlay" onClick={() => setDeletingCenter(null)}>
          <div className="modal-card" style={{ maxWidth: 400, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>Delete {deletingCenter.name}?</h3>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 20 }}>
              This also deletes its templates and wording. A center that still has reports cannot be deleted.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDeletingCenter(null)}>Cancel</button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteCenter}>Delete center</button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default Settings;
