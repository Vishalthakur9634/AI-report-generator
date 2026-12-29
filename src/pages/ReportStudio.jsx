import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUp,
  Mic,
  MicOff,
  FileText,
  Download,
  Printer,
  Copy,
  Edit3,
  Code2,
  ZoomIn,
  ZoomOut,
  Plus,
  Trash2,
  Save,
  Loader2,
  AlertCircle,
  Check,
  PenLine,
  RotateCcw,
  Send,
  Siren,
  Undo2,
  X,
} from 'lucide-react';
import { saveBlob } from '../services/api';
import { useApp } from '../components/AppContext';
import { useToast } from '../components/ToastContext';
import { CLINICAL_PRESETS, formatTagLabel } from '../data/clinicalPresets';
import { formatDate, getPatientName, getStage, isSigned } from '../data/reportStatus';
import { PAGE_WIDTH, useFitZoom } from '../hooks/useFitZoom';
import DeliverModal from '../components/DeliverModal';
import DocxPreview from '../components/DocxPreview';
import PreviousReports from '../components/PreviousReports';
import ReportDocumentPreview from '../components/ReportDocumentPreview';
import ReportStages from '../components/ReportStages';
import UrgentNotice from '../components/UrgentNotice';

const DEMO_KEYS = ['patient_id', 'patient_name', 'age', 'sex', 'ref_by', 'reg_date', 'report_date'];

const AI_STEPS = [
  'Reading clinical notes…',
  'Structuring organ findings…',
  'Checking template tags…',
  'Preparing DOCX letterhead…',
];

/** What an empty report looks like for the chosen study. */
const createSample = (format) => ({
  patient_id: '—',
  patient_name: 'Patient Name',
  age: '—',
  sex: '—',
  ref_by: 'Referring Clinician',
  reg_date: 'DD/MM/YYYY',
  report_date: 'DD/MM/YYYY',
  ...Object.fromEntries((format?.sections || []).map((s) => [s.key, s.normal])),
  impression: ['Template preview — enter notes on the left to draft a report.'],
});

const ReportStudio = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    health,
    templates,
    formats,
    refreshReports,
    settings,
    updateSettings,
    centers,
    activeCenter,
    canSign,
    pendingDraft,
    setPendingDraft,
    centerApi,
    centerBlob,
  } = useApp();
  const { addToast } = useToast();

  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [composerText, setComposerText] = useState('');
  const [submittedNote, setSubmittedNote] = useState('');
  const [isListening, setIsListening] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [aiStep, setAiStep] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [result, setResult] = useState(null);
  const [editableData, setEditableData] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isUpdatingDocx, setIsUpdatingDocx] = useState(false);
  const [panelMode, setPanelMode] = useState('summary'); // summary | edit | json
  const [manualZoom, setManualZoom] = useState(null);
  const [error, setError] = useState('');
  const [isOpening, setIsOpening] = useState(false);
  const [composerMode, setComposerMode] = useState('add'); // add | new, used while an unsigned report is open
  const [showReturn, setShowReturn] = useState(false);
  const [returnNote, setReturnNote] = useState('');
  const [showDeliver, setShowDeliver] = useState(false);
  const [showRateLimit, setShowRateLimit] = useState(false);
  const [showSign, setShowSign] = useState(false);

  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);
  const endRef = useRef(null);
  const docAreaRef = useRef(null);
  const handledDraftTsRef = useRef(null);
  const openedIdRef = useRef(null);

  const fitZoom = useFitZoom(docAreaRef);
  const zoom = manualZoom ?? fitZoom;
  const reportId = result?.report_id;
  const savedVersion = result?.version;
  const openId = searchParams.get('id');

  const selectedFormat = formats.find((f) => f.key === settings.formatKey) || formats[0] || null;
  const usableTemplates = useMemo(
    () => templates.filter((t) => t.modality === 'ALL' || t.modality === selectedFormat?.modality),
    [templates, selectedFormat]
  );
  const selectedTemplate = usableTemplates.find((t) => t._id === selectedTemplateId) || usableTemplates[0] || null;

  const stopDictation = useCallback(() => {
    listeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => stopDictation();
  }, [stopDictation]);

  const toggleDictation = () => {
    if (listeningRef.current) {
      stopDictation();
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addToast('Voice dictation requires Google Chrome or Edge.', 'error');
      return;
    }
    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = settings.dictationLang || 'en-US';
    rec.onstart = () => {
      listeningRef.current = true;
      setIsListening(true);
    };
    rec.onresult = (event) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const phrase = event.results[i][0].transcript.trim();
          if (phrase) {
            const cap = phrase.charAt(0).toUpperCase() + phrase.slice(1);
            chunk += (chunk ? ' ' : '') + (/[.!?]$/.test(cap) ? cap : `${cap}.`);
          }
        }
      }
      if (chunk) {
        setComposerText((prev) => (prev.trimEnd() ? `${prev.trimEnd()} ${chunk}` : chunk));
      }
    };
    rec.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') {
        addToast(`Microphone error: ${e.error}`, 'error');
      }
      listeningRef.current = false;
      setIsListening(false);
    };
    rec.onend = () => {
      listeningRef.current = false;
      setIsListening(false);
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      addToast('Could not start microphone.', 'error');
      setIsListening(false);
    }
  };

  // Animated AI loading steps + elapsed counter
  useEffect(() => {
    if (!isGenerating) {
      setAiStep(0);
      return;
    }
    setElapsedSec(0);
    const start = Date.now();
    const timer = setInterval(() => {
      const sec = (Date.now() - start) / 1000;
      setElapsedSec(sec);
      setAiStep(Math.min(AI_STEPS.length - 1, Math.floor(sec / 0.75)));
    }, 100);
    return () => clearInterval(timer);
  }, [isGenerating]);

  const showReport = useCallback((data) => {
    setResult(data);
    setEditableData(data.preview_data);
    setIsDirty(false);
    setPanelMode('summary');
  }, []);

  const generateReport = useCallback(
    async (rawText, tplId, fmtKey) => {
      const text = (rawText || '').trim();
      const targetTplId = tplId === null ? 'default-template' : tplId || selectedTemplate?._id || 'default-template';
      if (!text) return;

      if (listeningRef.current) stopDictation();

      setSubmittedNote(text);
      setComposerText('');
      setError('');
      setShowRateLimit(false);
      setResult(null);
      setEditableData(null);
      setIsDirty(false);
      setPanelMode('summary');
      setIsGenerating(true);
      setSearchParams({}, { replace: true });

      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);

      try {
        const data = await centerApi('/reports/generate', {
          method: 'POST',
          body: { template_id: targetTplId, format_key: fmtKey || selectedFormat?.key, transcript: text },
        });
        showReport(data);
        setComposerMode('add');
        openedIdRef.current = data._id;
        setSearchParams({ id: data._id }, { replace: true });
        refreshReports();
      } catch (err) {
        setComposerText(text); // keep the notes, so nothing has to be dictated again
        setSubmittedNote('');
        if (err.status === 429) setShowRateLimit(true);
        else setError(err.message);
      } finally {
        setIsGenerating(false);
      }
    },
    [selectedTemplate, selectedFormat, stopDictation, refreshReports, centerApi, setSearchParams, showReport]
  );

  // Consume pendingDraft from Home or "+ New report" button (guarded against StrictMode double-fire)
  useEffect(() => {
    if (!pendingDraft) return;
    if (pendingDraft.ts && handledDraftTsRef.current === pendingDraft.ts) return;
    handledDraftTsRef.current = pendingDraft.ts || Date.now();
    const draft = pendingDraft;
    setPendingDraft(null);
    if (draft.reset) {
      setResult(null);
      setEditableData(null);
      setSubmittedNote('');
      setComposerText('');
      setError('');
      setIsDirty(false);
      setPanelMode('summary');
      return;
    }
    if (draft.templateId) setSelectedTemplateId(draft.templateId);
    if (draft.formatKey) updateSettings({ formatKey: draft.formatKey });
    if (draft.autoGenerate && draft.transcript) {
      generateReport(draft.transcript, draft.templateId, draft.formatKey);
    } else if (draft.transcript) {
      setComposerText(draft.transcript);
    }
  }, [pendingDraft, setPendingDraft, generateReport, updateSettings]);

  const openReport = useCallback(async (id) => {
    openedIdRef.current = id;
    setIsOpening(true);
    try {
      const data = await centerApi(`/reports/${id}`);
      if (openedIdRef.current !== id) return; // another report was opened meanwhile
      setSubmittedNote('');
      setComposerText('');
      setComposerMode('add');
      setError('');
      showReport(data);
    } catch (err) {
      if (openedIdRef.current !== id) return;
      openedIdRef.current = null;
      setSearchParams({}, { replace: true });
      addToast(err.message, 'error');
    } finally {
      if (openedIdRef.current === id || !openedIdRef.current) setIsOpening(false);
    }
  }, [addToast, centerApi, setSearchParams, showReport]);

  // The address names the open report, so it survives a page reload
  useEffect(() => {
    if (!openId) openedIdRef.current = null;
    else if (openId !== openedIdRef.current) openReport(openId);
  }, [openId, openReport]);

  /** Sends a change to the server and shows the report it returns. */
  const updateReport = async (path, body, message, method = 'POST') => {
    setIsUpdatingDocx(true);
    try {
      showReport(await centerApi(`/reports/${reportId}${path}`, { method, body: { ...body, version: savedVersion } }));
      setShowSign(false);
      setShowReturn(false);
      refreshReports();
      addToast(message, 'success');
      return true;
    } catch (err) {
      if (path === '/notes' && err.status === 429) setShowRateLimit(true);
      else addToast(err.message, 'error', 6000);
      if (err.status === 409 && !isDirty && path !== '/notes') openReport(reportId); // show what a colleague changed
      return false;
    } finally {
      setIsUpdatingDocx(false);
    }
  };

  const handleSaveEdits = () => updateReport('', { preview_data: editableData }, 'Report saved.', 'PUT');
  const handleSign = () => updateReport('/sign', { confirm_warnings: true }, 'Report signed.');
  const handleReopen = () => updateReport('/reopen', {}, 'Report reopened as a draft.');
  const handleSubmitToDoctor = () => updateReport('/submit', {}, 'Sent to the doctor.');
  const handleReturn = () => updateReport('/return', { note: returnNote }, canSign ? 'Returned for changes.' : 'Report taken back.');

  const handleComposerSubmit = async () => {
    const text = composerText.trim();
    if (!text || isGenerating || isUpdatingDocx) return;
    if (!isAdding) {
      generateReport(text, selectedTemplate?._id);
      return;
    }
    if (isDirty) {
      addToast('Save your changes first.', 'error');
      return;
    }
    if (listeningRef.current) stopDictation();
    if (await updateReport('/notes', { transcript: text }, 'Notes added to the report.')) setComposerText('');
  };

  const handleDownload = async () => {
    try {
      saveBlob(await centerBlob(`/reports/${result.report_id}/download`), result.filename);
      addToast(`Downloaded ${result.filename}`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const loadDocx = useCallback(() => {
    void savedVersion; // load again after every saved change
    return centerBlob(`/reports/${reportId}/download`);
  }, [centerBlob, reportId, savedVersion]);

  const handleCopyText = async () => {
    const src = editableData || result?.preview_data;
    if (!src) return;
    const lines = Object.entries(src).map(([k, v]) =>
      Array.isArray(v)
        ? `${formatTagLabel(k).toUpperCase()}:\n${v.map((item, i) => `${i + 1}. ${item}`).join('\n')}`
        : `${formatTagLabel(k)}: ${v}`
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n\n'));
      addToast('Report text copied.', 'success');
    } catch {
      addToast('Could not access clipboard.', 'error');
    }
  };

  const handleCopyJson = async () => {
    const src = editableData || result?.preview_data;
    if (!src) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(src, null, 2));
      addToast('JSON copied.', 'success');
    } catch {
      addToast('Could not access clipboard.', 'error');
    }
  };

  const updateField = (key, value) => {
    setEditableData((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const updateImpression = (idx, value) => {
    setEditableData((prev) => {
      const list = Array.isArray(prev.impression) ? [...prev.impression] : [];
      list[idx] = value;
      return { ...prev, impression: list };
    });
    setIsDirty(true);
  };

  const currentData = editableData || result?.preview_data;
  const impressions = Array.isArray(currentData?.impression) ? currentData.impression : [];
  const needsReview = result?.needs_review || [];
  const warnings = result?.warnings || [];
  const isFinal = isSigned(result);
  const isEditable = Boolean(result) && !isFinal && (result.status !== 'review' || canSign);
  const isAdding = isEditable && composerMode === 'add';
  const isBusy = isGenerating || isUpdatingDocx;
  const labels = Object.fromEntries((result?.sections || []).map((s) => [s.key, s.label]));
  const getLabel = (key) => labels[key] || formatTagLabel(key);
  // A saved report is shown as its real Word file, so the screen, the print and the download are the same
  const showsWordFile = Boolean(result) && !isDirty;
  const docTitle = result?.filename || `${selectedTemplate?.name || 'Template'}.docx`;
  const modelShort = (result?.model || health.primary_model || 'gpt-oss-120b').split('/').pop();
  const headerTitle = result ? getPatientName(result) : 'New report';

  return (
    <div className="studio-split">
      {/* ==================== CENTER PANE ==================== */}
      <section className="studio-chat-pane no-print">
        {/* Minimal Top Header */}
        <div
          style={{
            height: 58,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            borderBottom: '1px solid var(--line)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <h1 style={{ fontSize: 15.5, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {headerTitle}
            </h1>
            {result && (
              <span className={`status-badge ${getStage(result.status).badge}`} style={{ whiteSpace: 'nowrap' }}>{getStage(result.status).label}</span>
            )}
          </div>

          {result && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {isEditable && <button
                type="button"
                className={`btn btn-sm ${panelMode === 'edit' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPanelMode((m) => (m === 'edit' ? 'summary' : 'edit'))}
              >
                <Edit3 size={13} /> Edit
              </button>}
              <button
                type="button"
                className={`btn btn-sm ${panelMode === 'json' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPanelMode((m) => (m === 'json' ? 'summary' : 'json'))}
              >
                <Code2 size={13} /> JSON
              </button>
            </div>
          )}
        </div>

        {result && <ReportStages status={result.status} />}

        {/* Scrollable Content Column */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px 34px' }}>
          <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
            {/* EMPTY STATE */}
            {!result && !isGenerating && !submittedNote && isOpening && (
              <p className="list-note">Opening the report…</p>
            )}
            {!result && !isGenerating && !submittedNote && !isOpening && (
              <div style={{ paddingTop: 'clamp(28px, 10vh, 72px)' }}>
                <h2 style={{ fontSize: 30, fontWeight: 600, color: 'var(--ink)', marginBottom: 8 }}>
                  Start a clinical report
                </h2>
                <p style={{ fontSize: 14.5, color: 'var(--ink-muted)', marginBottom: 20, lineHeight: 1.55 }}>
                  Type shorthand findings or dictate below. Aarogya formats the full report and highlights key impressions alongside your letterhead on the right.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {CLINICAL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        updateSettings({ formatKey: 'usg-abdomen' });
                        generateReport(preset.transcript, null, 'usg-abdomen');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-panel)',
                        border: '1px solid var(--line)',
                        background: 'var(--white)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'var(--mist)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'var(--white)';
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>{preset.label}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{preset.summary}</div>
                      </div>
                      <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--brand)' }}>Use sample</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* SUBMITTED USER DICTATION BUBBLE */}
            {submittedNote && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div
                  style={{
                    maxWidth: '88%',
                    padding: '11px 15px',
                    borderRadius: 12,
                    background: 'var(--mist)',
                    color: 'var(--ink)',
                    fontSize: 14,
                    lineHeight: 1.55,
                  }}
                >
                  {submittedNote}
                </div>
              </div>
            )}

            {/* ERROR CALLOUT */}
            {error && (
              <div className="callout-error" style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <AlertCircle size={17} color="var(--brick)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: 'var(--brick)' }}>Could not generate report.</strong> {error}
                </div>
              </div>
            )}

            {/* AI TYPE LOADING (Calm, editorial, unmistakable AI feel!) */}
            {isGenerating && (
              <div className="animate-fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span className="ai-dot" />
                      <span className="ai-dot" />
                      <span className="ai-dot" />
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink)' }}>
                      {AI_STEPS[aiStep]}
                    </span>
                  </div>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {elapsedSec.toFixed(1)}s
                  </span>
                </div>

                {/* Progress Step List */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12.5 }}>
                  {AI_STEPS.map((label, idx) => {
                    const done = aiStep > idx;
                    const active = aiStep === idx;
                    return (
                      <span
                        key={label}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          color: done ? 'var(--brand)' : active ? 'var(--ink)' : 'var(--ink-subtle)',
                          fontWeight: active ? 500 : 400,
                        }}
                      >
                        {done ? <Check size={12} /> : <span style={{ width: 6, height: 6, borderRadius: '50%', background: active ? 'var(--brand)' : 'var(--line)' }} />}
                        {label.replace('…', '')}
                      </span>
                    );
                  })}
                </div>

                {/* Soft Paper Skeleton Card with Marker Highlight Shimmer */}
                <div
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 12,
                    padding: '20px 22px',
                    background: 'var(--white)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 11,
                  }}
                >
                  <div className="paper-skeleton" style={{ width: '36%', height: 14, marginBottom: 4 }} />
                  <div className="paper-skeleton" style={{ width: '98%' }} />
                  <div className="paper-skeleton" style={{ width: '88%' }} />
                  <div className="paper-skeleton" style={{ width: '94%' }} />
                  <div className="paper-skeleton" style={{ width: '74%' }} />
                  <div style={{ height: 4 }} />
                  <div className="paper-skeleton-marker" style={{ width: '68%' }} />
                  <div className="paper-skeleton-marker" style={{ width: '52%' }} />
                </div>
              </div>
            )}

            {/* COMPLETED AI RESPONSE */}
            {result && currentData && !isGenerating && (
              <div className="animate-fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {result.urgent && (
                  <UrgentNotice key={result._id} report={result} busy={isUpdatingDocx || isDirty} onChange={updateReport} />
                )}
                {result.return_note && (
                  <div className="callout-error"><strong>The doctor asked for a change:</strong> {result.return_note}</div>
                )}

                {/* Natural AI Lead Summary with warm yellow marker citations */}
                <div style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--ink)' }}>
                  This is the{' '}
                  <strong>{result.modality || 'USG'}</strong> report for{' '}
                  <strong>{currentData.patient_name || 'the patient'}</strong>.{' '}
                  {impressions.length > 0 && (
                    <>
                      Key impression{impressions.length > 1 ? 's' : ''}:{' '}
                      {impressions.map((imp, idx) => (
                        <React.Fragment key={idx}>
                          <span className={settings.highlightSummary ? 'marker-highlight' : undefined}>
                            {imp.replace(/\.$/, '')}
                          </span>
                          {idx < impressions.length - 1 ? '; ' : '.'}
                        </React.Fragment>
                      ))}
                    </>
                  )}
                </div>

                {/* Fields the notes did not cover: never presented as normal */}
                {needsReview.length > 0 && (
                  <div className="callout-error" role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <AlertCircle size={17} color="var(--brick)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong style={{ color: 'var(--brick)' }}>Review before signing.</strong>{' '}
                      The notes do not cover: {needsReview.map(getLabel).join(', ')}.
                      {isEditable && ' Dictate them in the box below, or click Edit.'}
                    </div>
                  </div>
                )}

                {warnings.length > 0 && !isFinal && (
                  <div className="callout-error" role="alert">
                    <strong style={{ color: 'var(--brick)' }}>Check against the dictation:</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {warnings.map((warning) => <li key={warning}>{warning}</li>)}
                    </ul>
                  </div>
                )}

                {isFinal && (
                  <div className="callout-info">
                    Signed by <strong>{result.signed_by}</strong> on {formatDate(result.signed_at)}.
                    {result.delivered_at && ` Given to the patient on ${formatDate(result.delivered_at)}.`}
                    {result.opened_at && ` The patient opened the link on ${formatDate(result.opened_at)}.`}
                  </div>
                )}

                {/* Source Pill */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <span className="source-pill">
                    <FileText size={13} color="var(--ink-muted)" />
                    {result.format_name} · {result.template_name}
                  </span>
                  <span className="source-pill mono" style={{ fontSize: 11.5 }}>
                    {modelShort}
                    {result.latency_ms ? ` · ${(result.latency_ms / 1000).toFixed(2)}s` : ''}
                  </span>
                </div>

                {/* MODE 1: Structured Report Card */}
                {panelMode === 'summary' && (
                  <div
                    style={{
                      border: '1px solid var(--line)',
                      borderRadius: 12,
                      padding: '20px 22px',
                      background: 'var(--white)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>
                        Structured findings
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        {currentData.age || '—'} · {currentData.sex || '—'}
                      </span>
                    </div>

                    {Object.entries(currentData)
                      .filter(([k, v]) => !DEMO_KEYS.includes(k) && k !== 'impression' && v)
                      .map(([k, v]) => {
                        const cleaned = String(v).trim().replace(/^(?:is|are)\s+/i, '');
                        const pretty = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : '';
                        return (
                          <div key={k} style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--ink)' }}>
                            <strong style={{ fontWeight: 600 }}>{getLabel(k)}:</strong>{' '}
                            <span style={{ color: 'var(--ink-secondary)' }}>{pretty}</span>
                          </div>
                        );
                      })}
                  </div>
                )}

                {/* MODE 2: Inline Field Editor */}
                {panelMode === 'edit' && editableData && (
                  <div
                    style={{
                      border: '1px solid var(--line)',
                      borderRadius: 12,
                      padding: '18px 20px',
                      background: 'var(--white)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>Edit report fields</span>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!isDirty || isUpdatingDocx}
                        onClick={handleSaveEdits}
                      >
                        {isUpdatingDocx ? <Loader2 size={13} className="spin-slow" /> : <Save size={13} />}
                        Save changes
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                      {DEMO_KEYS.filter((k) => k in editableData).map((key) => (
                        <div key={key}>
                          <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-muted)', marginBottom: 4 }}>
                            {formatTagLabel(key)}
                          </label>
                          <input
                            className="input"
                            style={{ padding: '7px 10px', fontSize: 13.5 }}
                            value={editableData[key] || ''}
                            onChange={(e) => updateField(key, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>

                    {Object.keys(editableData)
                      .filter((k) => !DEMO_KEYS.includes(k) && k !== 'impression')
                      .map((key) => (
                        <div key={key}>
                          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ink-muted)', marginBottom: 4 }}>
                            <span>{getLabel(key)}</span>
                            <span className="mono" style={{ fontSize: 11 }}>{`{${key}}`}</span>
                          </label>
                          <textarea
                            className="input"
                            rows={2}
                            style={{ padding: '8px 10px', fontSize: 13.5, resize: 'vertical' }}
                            value={editableData[key] || ''}
                            onChange={(e) => updateField(key, e.target.value)}
                          />
                        </div>
                      ))}

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Impression lines</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 8px', fontSize: 12 }}
                          onClick={() => {
                            setEditableData((prev) => ({
                              ...prev,
                              impression: [...(Array.isArray(prev.impression) ? prev.impression : []), ''],
                            }));
                            setIsDirty(true);
                          }}
                        >
                          <Plus size={12} /> Add line
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {impressions.map((imp, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <input
                              className="input"
                              style={{ padding: '7px 10px', fontSize: 13.5 }}
                              value={imp}
                              onChange={(e) => updateImpression(idx, e.target.value)}
                            />
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ width: 32, height: 32, color: 'var(--brick)' }}
                              onClick={() => {
                                setEditableData((prev) => ({
                                  ...prev,
                                  impression: prev.impression.filter((_, i) => i !== idx),
                                }));
                                setIsDirty(true);
                              }}
                              aria-label="Remove line"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* MODE 3: JSON Viewer */}
                {panelMode === 'json' && (
                  <div style={{ border: '1px solid var(--line)', borderRadius: 12, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--mist)', borderBottom: '1px solid var(--line)' }}>
                      <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-secondary)' }}>Mapped template JSON</span>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyJson}>
                        <Copy size={12} /> Copy JSON
                      </button>
                    </div>
                    <pre
                      className="mono"
                      style={{
                        padding: 16,
                        fontSize: 12,
                        lineHeight: 1.6,
                        background: 'var(--white)',
                        color: 'var(--ink)',
                        overflowX: 'auto',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {JSON.stringify(currentData, null, 2)}
                    </pre>
                  </div>
                )}

                {isDirty && (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    You have unsaved changes. Save them before you sign or download.
                  </div>
                )}

                <PreviousReports key={`earlier-${result._id}`} report={result} />

                {/* Action Button Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                  {canSign && !isFinal && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={needsReview.length > 0 || isDirty || isUpdatingDocx}
                      title={needsReview.length > 0 ? 'Complete the highlighted fields first' : undefined}
                      onClick={() => setShowSign(true)}
                    >
                      <PenLine size={14} /> Sign report
                    </button>
                  )}
                  {result.status === 'draft' && (
                    <button type="button" className={`btn btn-sm ${canSign ? 'btn-secondary' : 'btn-primary'}`} disabled={isDirty || isUpdatingDocx} onClick={handleSubmitToDoctor}>
                      <Send size={14} /> Send to doctor
                    </button>
                  )}
                  {result.status === 'review' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={isDirty || isUpdatingDocx}
                      onClick={() => { setReturnNote(''); if (canSign) setShowReturn(true); else handleReturn(); }}
                    >
                      <Undo2 size={14} /> {canSign ? 'Return for changes' : 'Take back'}
                    </button>
                  )}
                  {isFinal && (
                    <button type="button" className={`btn btn-sm ${result.status === 'final' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setShowDeliver(true)}>
                      <Send size={14} /> {result.status === 'final' ? 'Give to patient' : 'Give again'}
                    </button>
                  )}
                  {canSign && isFinal && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={isUpdatingDocx} onClick={handleReopen}>
                      <RotateCcw size={14} /> Reopen
                    </button>
                  )}
                  {!result.urgent && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={isDirty || isUpdatingDocx} onClick={() => updateReport('/urgent', { urgent: true }, 'Marked as urgent.')}>
                      <Siren size={14} /> Mark urgent
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary btn-sm" disabled={isDirty} onClick={handleDownload}>
                    <Download size={14} /> Download .DOCX
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                    <Printer size={14} /> Print / PDF
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyText}>
                    <Copy size={14} /> Copy text
                  </button>
                </div>

                <details className="report-log">
                  <summary>Who did what</summary>
                  <ol>
                    {result.events.map((event) => (
                      <li key={`${event.at}-${event.action}`}>
                        {event.action.charAt(0).toUpperCase() + event.action.slice(1)} by {event.by}, {formatDate(event.at)}
                        {event.note && `: ${event.note}`}
                      </li>
                    ))}
                  </ol>
                </details>
              </div>
            )}

            <div ref={endRef} />
          </div>
        </div>

        {/* Sticky Bottom Composer */}
        <div style={{ padding: '14px 28px 16px', background: 'var(--white)', borderTop: '1px solid var(--line)', flexShrink: 0 }}>
          <div style={{ maxWidth: 640, margin: '0 auto' }}>
            {isEditable && (
              <div className="segmented" role="group" aria-label="Use these notes for">
                <button type="button" aria-pressed={isAdding} onClick={() => setComposerMode('add')}>Add to {getPatientName(result)}</button>
                <button type="button" aria-pressed={!isAdding} onClick={() => setComposerMode('new')}>New report</button>
              </div>
            )}
            <div className={`composer-box ${isListening ? 'recording' : ''}`} style={{ padding: '12px 14px 10px' }}>
              <textarea
                className="composer-textarea"
                rows={2}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey || !e.shiftKey) && e.key === 'Enter' && !isBusy) {
                    e.preventDefault();
                    handleComposerSubmit();
                  }
                }}
                placeholder={isAdding ? 'Dictate what is missing, e.g. “spleen 11 cm, rest normal”' : 'Paste shorthand notes or dictate findings…'}
                style={{ fontSize: 14 }}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`chip-btn ${isListening ? 'recording' : ''}`}
                    style={{ padding: '5px 10px', fontSize: 12.5 }}
                    onClick={toggleDictation}
                  >
                    {isListening ? (
                      <>
                        <span className="ai-wave-bars" aria-hidden="true">
                          <span /><span /><span /><span />
                        </span>
                        <MicOff size={13} /> Stop
                      </>
                    ) : (
                      <>
                        <Mic size={13} /> Voice dictate
                      </>
                    )}
                  </button>
                  {!isAdding && <select
                    aria-label="Study"
                    value={selectedFormat?.key || ''}
                    onChange={(e) => updateSettings({ formatKey: e.target.value })}
                    className="chip-btn"
                    style={{ padding: '5px 9px', fontSize: 12.5 }}
                  >
                    {formats.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
                  </select>}
                  {!isAdding && <select
                    aria-label="Template"
                    value={selectedTemplate?._id || ''}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="chip-btn"
                    style={{ padding: '5px 9px', fontSize: 12.5 }}
                  >
                    {usableTemplates.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                  </select>}
                </div>

                <button
                  type="button"
                  className="btn-send"
                  disabled={!composerText.trim() || isBusy}
                  onClick={handleComposerSubmit}
                  aria-label={isAdding ? 'Add notes to report' : 'Generate report'}
                >
                  {isBusy ? <Loader2 size={15} className="spin-slow" /> : <ArrowUp size={16} strokeWidth={2.2} />}
                </button>
              </div>
            </div>

            <div style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--ink-subtle)', marginTop: 8 }}>
              Aarogya can make mistakes. Always review clinical findings before signing the final report.
            </div>
          </div>
        </div>
      </section>

      {/* ==================== RIGHT PANE (True A4 Report Sheet on Mist Desk) ==================== */}
      <aside className="studio-doc-pane">
        <div
          className="no-print"
          style={{
            height: 58,
            padding: '0 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            borderBottom: '1px solid var(--line)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {docTitle}
            </span>
            {centers.length > 1 && (
              <select
                aria-label="Diagnostic center letterhead"
                value={activeCenter.id}
                onChange={(e) => updateSettings({ activeCenterId: e.target.value })}
                className="chip-btn"
                style={{ padding: '4px 8px', fontSize: 12 }}
              >
                {centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)', marginRight: 4 }}>A4 · {Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={() => setManualZoom(Math.max(0.42, +(zoom - 0.1).toFixed(2)))}
              title="Zoom out"
            >
              <ZoomOut size={13} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={() => setManualZoom(Math.min(1.1, +(zoom + 0.1).toFixed(2)))}
              title="Zoom in"
            >
              <ZoomIn size={13} />
            </button>
            {manualZoom !== null && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px', fontSize: 11.5 }}
                onClick={() => setManualZoom(null)}
              >
                Fit
              </button>
            )}
          </div>
        </div>

        <div ref={docAreaRef} className="doc-scroll-area" style={{ flex: 1, overflow: 'auto', padding: '24px 20px 36px' }}>
          <div
            className="print-zoom-wrapper"
            style={{
              width: `${PAGE_WIDTH * zoom}px`,
              height: `${1123 * zoom}px`,
              margin: '0 auto',
              position: 'relative',
            }}
          >
            <div
              style={{
                width: PAGE_WIDTH,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              {showsWordFile ? (
                <DocxPreview key={`${reportId}-${savedVersion}`} load={loadDocx} isDraft={!isFinal} />
              ) : (
                <ReportDocumentPreview
                  data={currentData || createSample(selectedFormat)}
                  center={activeCenter}
                  title={result?.title || selectedFormat?.title}
                  sections={result?.sections || selectedFormat?.sections}
                  isDraft={Boolean(result) && !isFinal}
                />
              )}
            </div>
          </div>
        </div>
      </aside>

      {showSign && (
        <div className="modal-overlay no-print" onClick={() => setShowSign(false)}>
          <div className="modal-card" role="dialog" aria-label="Sign report" style={{ maxWidth: 460, padding: 26 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 10 }}>Sign this report?</h3>
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginBottom: 14, lineHeight: 1.55 }}>
              By signing, you confirm that you have checked every finding, measurement and side for{' '}
              <strong>{currentData?.patient_name}</strong>.
            </p>
            {warnings.length > 0 && (
              <div className="callout-error" style={{ marginBottom: 16 }}>
                <strong style={{ color: 'var(--brick)' }}>You are also confirming these warnings:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {warnings.map((warning) => <li key={warning}>{warning}</li>)}
                </ul>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowSign(false)}>Cancel</button>
              <button type="button" className="btn btn-primary btn-sm" disabled={isUpdatingDocx} onClick={handleSign}>
                I have checked it, sign
              </button>
            </div>
          </div>
        </div>
      )}

      {showReturn && (
        <div className="modal-overlay no-print" onClick={() => setShowReturn(false)}>
          <form
            className="modal-card" role="dialog" aria-label="Return for changes" style={{ maxWidth: 440, padding: 26 }}
            onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); handleReturn(); }}
          >
            <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 12 }}>What should be changed?</h3>
            <textarea className="input" aria-label="What should be changed?" required autoFocus maxLength={500} rows={3} value={returnNote} onChange={(e) => setReturnNote(e.target.value)} style={{ resize: 'vertical' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowReturn(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={isUpdatingDocx}>Return for changes</button>
            </div>
          </form>
        </div>
      )}

      {showDeliver && isFinal && (
        <DeliverModal key={result._id} report={result} onClose={() => setShowDeliver(false)} onReport={(data) => { showReport(data); refreshReports(); }} />
      )}

      {/* Rate Limit Modal */}
      {showRateLimit && (
        <div className="modal-overlay no-print" onClick={() => setShowRateLimit(false)}>
          <div className="modal-card" style={{ maxWidth: 440, padding: 26 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: 17, fontWeight: 600 }}>Rate limit reached</h3>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30, border: 'none' }}
                onClick={() => setShowRateLimit(false)}
              >
                <X size={15} />
              </button>
            </div>
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)', lineHeight: 1.55, marginBottom: 18 }}>
              The Groq API temporarily throttled requests on this key. Wait a minute and try again, or check quota in{' '}
              <a href="https://console.groq.com" target="_blank" rel="noreferrer" style={{ color: 'var(--brand)', textDecoration: 'underline' }}>
                console.groq.com
              </a>.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowRateLimit(false)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setShowRateLimit(false);
                  handleComposerSubmit();
                }}
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportStudio;
