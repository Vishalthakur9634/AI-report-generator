import React, { useCallback, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, Search, FileText, Trash2, Eye, Upload, X, Loader2, Check } from 'lucide-react';
import { saveBlob } from '../services/api';
import { useApp } from '../components/AppContext';
import { useToast } from '../components/ToastContext';
import DocxPreview from '../components/DocxPreview';
import TemplateMapper from '../components/TemplateMapper';

const TABS = ['All templates', 'USG', 'X-RAY', 'CT/MRI', 'DOPPLER'];

const TemplateManager = () => {
  const navigate = useNavigate();
  const {
    templates, templatesLoading, refreshTemplates, formats, settings, updateSettings, setPendingDraft, isAdmin, centerApi, centerBlob,
  } = useApp();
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
  const [analysis, setAnalysis] = useState(null); // lines found in an old report
  const inputRef = useRef(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      const tabMatch = activeTab === 'All templates' || ['ALL', activeTab].includes(t.modality);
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

  const closeUpload = () => {
    setUploadOpen(false);
    setAnalysis(null);
    setFile(null);
    setName('');
  };

  /** Without a mapping, an old report is first shown line by line for checking. */
  const submitFile = async (mapping) => {
    if (!file || !name.trim()) {
      addToast('Provide a template name and .docx file.', 'error');
      return;
    }
    const createForm = (fields) => {
      const form = new FormData();
      Object.entries(fields).forEach(([key, value]) => form.append(key, value));
      return form;
    };
    setIsUploading(true);
    try {
      if (!mapping) {
        const found = await centerApi('/templates/analyze', { method: 'POST', body: createForm({ file }) });
        if (!found.has_tags) {
          setAnalysis(found);
          return;
        }
      }
      const saved = await centerApi('/templates/upload', {
        method: 'POST',
        body: createForm({ name: name.trim(), modality, ...(mapping && { mapping: JSON.stringify(mapping) }), file }),
      });
      closeUpload();
      await refreshTemplates();
      setPreviewTpl(saved);
      addToast([`Created "${saved.name}".`, ...saved.warnings].join(' '), saved.warnings.length ? 'info' : 'success', 7000);
    } catch (err) {
      addToast(err.message, 'error', 6000);
    } finally {
      setIsUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await centerApi(`/templates/${deleteTarget._id}`, { method: 'DELETE' });
      addToast(`Deleted "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      refreshTemplates();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const startWithTemplate = (tpl) => {
    const current = formats.find((f) => f.key === settings.formatKey);
    if (tpl.modality !== 'ALL' && current?.modality !== tpl.modality) {
      const match = formats.find((f) => f.modality === tpl.modality);
      if (match) updateSettings({ formatKey: match.key });
    }
    setPendingDraft({ templateId: tpl._id, ts: Date.now() });
    navigate('/reports');
  };

  const previewId = previewTpl?._id;
  const loadSample = useCallback(() => centerBlob(`/templates/${previewId}/sample`), [centerBlob, previewId]);
  const downloadSample = () =>
    loadSample().then((blob) => saveBlob(blob, `${previewTpl.name} sample.docx`)).catch((err) => addToast(err.message, 'error'));

  return (
    <div className="animate-fade-in" style={{ padding: '40px clamp(20px, 4vw, 56px) 64px', maxWidth: 1080, width: '100%' }}>
      {/* Header Row (Exact Nira Page 4 rhythm) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>Templates</h1>
          <p style={{ fontSize: 14.5, color: 'var(--ink-muted)' }}>
            Upload an old Word report, and Medra turns it into this center&apos;s own template.
          </p>
        </div>

        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => setUploadOpen(true)}>
            <Plus size={16} /> Add template
          </button>
        )}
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
                    {tpl.modality === 'ALL' ? 'All studies' : tpl.modality}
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
                        onClick={() => startWithTemplate(tpl)}
                      >
                        Use
                      </button>
                      {!tpl.is_default && isAdmin && (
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

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 20px', fontSize: 12.5, color: 'var(--ink-muted)', borderBottom: '1px solid var(--line)' }}>
              <span>Filled with sample data. Download it to check the exact layout in Word.</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={downloadSample}>
                <Download size={13} /> Download sample
              </button>
            </div>

            <div style={{ padding: 24, maxHeight: '66vh', overflow: 'auto', background: 'var(--mist)' }}>
              <DocxPreview key={previewId} load={loadSample} />
            </div>
          </div>
        </div>
      )}

      {/* Add Template Modal */}
      {uploadOpen && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: analysis ? 820 : 480, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>{analysis ? 'Check the lines' : 'Add a template'}</h3>
              <button type="button" className="icon-btn" style={{ width: 30, height: 30, border: 'none' }} aria-label="Close" onClick={closeUpload}>
                <X size={16} />
              </button>
            </div>

            {analysis ? (
              <TemplateMapper analysis={analysis} busy={isUploading} onBack={() => setAnalysis(null)} onSave={submitFile} />
            ) : (
            <form onSubmit={(e) => { e.preventDefault(); submitFile(); }} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                        An old report from this center, or a file with tags like {'{patient_name}'} · Maximum 10 MB
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={closeUpload}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={!file || isUploading}>
                  {isUploading ? <Loader2 size={14} className="spin-slow" /> : <Upload size={14} />}
                  Continue
                </button>
              </div>
            </form>
            )}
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
