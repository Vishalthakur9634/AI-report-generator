import React, { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, FileText, Trash2, Eye, Upload, X, Loader2, Check } from 'lucide-react';
import { API_URL } from '../services/api';
import { useApp } from '../components/AppContext';
import { useToast } from '../components/ToastContext';
import ReportDocumentPreview from '../components/ReportDocumentPreview';

const TABS = ['All templates', 'USG', 'X-RAY', 'CT/MRI', 'DOPPLER'];

const PREVIEW_DATA = {
  patient_id: 'UHID-102594',
  patient_name: 'Sample Patient Name',
  age: '36 Yrs',
  sex: 'Male',
  ref_by: 'DR. REFERRING CLINICIAN',
  reg_date: '24/12/2026 09:15:00',
  report_date: '24/12/2026 09:30:00',
  liver_finding: 'is normal in size, shape, and echotexture. No focal lesion seen.',
  gallbladder_finding: 'is well distended with normal wall thickness. No calculus seen.',
  pancreas_finding: 'is normal in size and echotexture.',
  spleen_finding: 'is normal in size and echotexture.',
  kidneys_finding: 'are normal in size, position, and corticomedullary differentiation.',
  urinary_bladder_finding: 'is adequately distended with normal wall thickness.',
  prostate_finding: 'Normal in size and echotexture with intact capsule.',
  additional_finding: 'No free fluid seen in the peritoneal cavity.',
  impression: [
    'Sample letterhead layout with placeholder clinical data.',
    'All AI-mapped findings appear automatically inside these exact fields.',
  ],
};

const TemplateManager = () => {
  const navigate = useNavigate();
  const { health, templates, templatesLoading, refreshTemplates, setPendingDraft, activeCenter } = useApp();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All templates');
  const [previewTpl, setPreviewTpl] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [modality, setModality] = useState('USG');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef(null);

  const isStateless = health.mode !== 'mongodb';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      const tabMatch = activeTab === 'All templates' || (t.modality || '').toUpperCase() === activeTab;
      const searchMatch =
        !q ||
        (t.name || '').toLowerCase().includes(q) ||
        (t.modality || '').toLowerCase().includes(q) ||
        (t.detected_tags || []).some((tag) => tag.toLowerCase().includes(q));
      return tabMatch && searchMatch;
    });
  }, [templates, search, activeTab]);

  const handleFilePick = (picked) => {
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith('.docx')) {
      addToast('Only .docx files are supported.', 'error');
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      addToast('File size must be under 10 MB.', 'error');
      return;
    }
    setFile(picked);
    if (!name.trim()) {
      setName(picked.name.replace(/\.docx$/i, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !name.trim()) {
      addToast('Provide a template name and .docx file.', 'error');
      return;
    }
    setIsUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('name', name.trim());
    fd.append('modality', modality);
    try {
      const res = await fetch(`${API_URL}/templates/upload`, { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `Upload failed (HTTP ${res.status})`);
      addToast(`Uploaded "${name.trim()}".`, 'success');
      setFile(null);
      setName('');
      setUploadOpen(false);
      refreshTemplates();
    } catch (err) {
      addToast(err.message, 'error', 4500);
    } finally {
      setIsUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`${API_URL}/templates/${deleteTarget._id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Delete failed.');
      addToast(`Deleted "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      refreshTemplates();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: '40px clamp(20px, 4vw, 56px) 64px', maxWidth: 1080, width: '100%' }}>
      {/* Header Row (Exact Nira Page 4 rhythm) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>Templates</h1>
          <p style={{ fontSize: 14.5, color: 'var(--ink-muted)' }}>
            Templates you add here can be used in any report.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={() => setUploadOpen(true)}>
          <Plus size={16} /> Add template
        </button>
      </div>

      {/* Search Bar */}
      <div style={{ position: 'relative', marginBottom: 18 }}>
        <Search size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
        <input
          type="text"
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, modality, or tag"
          style={{ paddingLeft: 38, height: 42 }}
        />
      </div>

      {/* Underline Filter Tabs */}
      <div className="underline-tabs" style={{ marginBottom: 6 }}>
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`underline-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'X-RAY' ? 'X-Ray' : tab === 'DOPPLER' ? 'Doppler' : tab}
          </button>
        ))}
      </div>

      {/* Hairline-Divided Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 620 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--line)' }}>
              {['Name', 'Modality', 'Tags', 'Status', ''].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: '12px 8px',
                    fontSize: 12.5,
                    fontWeight: 500,
                    color: 'var(--ink-muted)',
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {templatesLoading ? (
              <tr>
                <td colSpan={5} style={{ padding: '20px 8px' }}>
                  <div className="paper-skeleton" style={{ height: 16, width: '60%' }} />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '32px 8px', textAlign: 'center', fontSize: 14, color: 'var(--ink-muted)' }}>
                  No matching templates found.
                </td>
              </tr>
            ) : (
              filtered.map((tpl) => (
                <tr
                  key={tpl._id}
                  style={{ borderBottom: '1px solid var(--line)', transition: 'background 0.14s ease', cursor: 'pointer' }}
                  onClick={() => setPreviewTpl(tpl)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--mist)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <td style={{ padding: '14px 8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <FileText size={16} color="var(--ink-muted)" strokeWidth={1.7} />
                      <span style={{ fontSize: 14.5, fontWeight: 500, color: 'var(--ink)' }}>{tpl.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 8px', fontSize: 14, color: 'var(--ink-secondary)' }}>
                    {tpl.modality}
                  </td>
                  <td style={{ padding: '14px 8px', fontSize: 14, color: 'var(--ink-secondary)' }}>
                    {tpl.detected_tags?.length || 0} fields
                  </td>
                  <td style={{ padding: '14px 8px' }}>
                    <span className="status-badge ready">Ready</span>
                  </td>
                  <td style={{ padding: '14px 8px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setPreviewTpl(tpl)}
                      >
                        <Eye size={13} /> Preview
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setPendingDraft({ templateId: tpl._id, ts: Date.now() });
                          navigate('/reports');
                        }}
                      >
                        Use
                      </button>
                      {!(tpl.is_default && isStateless) && (
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30, color: 'var(--brick)' }}
                          onClick={() => setDeleteTarget(tpl)}
                          title="Delete template"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mode Notice Callout (Matches Nira Page 4 bordered banner) */}
      {isStateless && (
        <div className="callout-info" style={{ marginTop: 22 }}>
          <strong style={{ color: 'var(--ink)' }}>Local workspace mode.</strong> The default{' '}
          <strong>Veridian Diagnostics USG Template</strong> is loaded from disk and ready to use. To upload and store additional custom templates, connect the MongoDB backend (<span className="mono" style={{ fontSize: 12.5 }}>backend-node</span>).
        </div>
      )}

      {/* Preview Layout Modal */}
      {previewTpl && (
        <div className="modal-overlay" onClick={() => setPreviewTpl(null)}>
          <div className="modal-card" style={{ maxWidth: 860, overflow: 'hidden', padding: 0 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderBottom: '1px solid var(--line)', background: 'var(--white)' }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>{previewTpl.name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  {previewTpl.modality} · {previewTpl.detected_tags?.length || 0} auto-detected tags
                </div>
              </div>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30, border: 'none' }} onClick={() => setPreviewTpl(null)}>
                <X size={16} />
              </button>
            </div>

            {previewTpl.detected_tags?.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '12px 20px', background: 'var(--white)', borderBottom: '1px solid var(--line)' }}>
                {previewTpl.detected_tags.map((tag) => (
                  <span key={tag} className="tag-chip">{`{${tag}}`}</span>
                ))}
              </div>
            )}

            <div style={{ padding: 24, maxHeight: '72vh', overflowY: 'auto', background: 'var(--mist)' }}>
              <div style={{ width: 619, height: 876, margin: '0 auto', position: 'relative' }}>
                <div style={{ width: 794, transform: 'scale(0.78)', transformOrigin: 'top left' }}>
                  <ReportDocumentPreview
                    data={PREVIEW_DATA}
                    center={activeCenter}
                    templateName={previewTpl.name}
                    modality={previewTpl.modality}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Template Modal */}
      {uploadOpen && (
        <div className="modal-overlay" onClick={() => setUploadOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 480, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>Add a template</h3>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30, border: 'none' }} onClick={() => setUploadOpen(false)}>
                <X size={16} />
              </button>
            </div>

            {isStateless && (
              <div className="callout-error" style={{ marginBottom: 16, fontSize: 13 }}>
                Template uploading is disabled in local stateless mode. Switch to the MongoDB backend (<span className="mono">backend-node</span>) to persist custom files.
              </div>
            )}

            <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Template name</label>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Standard Chest X-Ray"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Modality</label>
                <select className="input" value={modality} onChange={(e) => setModality(e.target.value)}>
                  <option value="USG">USG</option>
                  <option value="X-RAY">X-Ray</option>
                  <option value="CT/MRI">CT / MRI</option>
                  <option value="DOPPLER">Doppler</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Word file (.docx)</label>
                <div
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFilePick(e.dataTransfer?.files?.[0]);
                  }}
                  style={{
                    padding: '26px 16px',
                    borderRadius: 'var(--radius-panel)',
                    border: `1.5px dashed ${isDragging ? 'var(--pine)' : file ? 'var(--pine)' : 'var(--line-strong)'}`,
                    background: isDragging || file ? 'var(--pine-soft)' : 'var(--mist)',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".docx"
                    style={{ display: 'none' }}
                    onChange={(e) => handleFilePick(e.target.files?.[0])}
                  />
                  {file ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                      <Check size={20} color="var(--pine)" />
                      <span style={{ fontSize: 13.5, fontWeight: 600 }}>{file.name}</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{(file.size / 1024).toFixed(1)} KB</span>
                    </div>
                  ) : (
                    <>
                      <Upload size={20} color="var(--ink-muted)" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontSize: 13.5, color: 'var(--ink)' }}>Drop a .docx file or click to browse</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>Maximum 10 MB</div>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setUploadOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={!file || isUploading}>
                  {isUploading ? <Loader2 size={14} className="spin-slow" /> : <Upload size={14} />}
                  Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal-card" style={{ maxWidth: 400, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 8 }}>Delete template?</h3>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 20 }}>
              This removes <strong>{deleteTarget.name}</strong> permanently.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete} disabled={isDeleting}>
                {isDeleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TemplateManager;
