import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, Mic, MicOff, FileText, Stethoscope, Activity, FileCheck2 } from 'lucide-react';
import { useApp } from '../components/AppContext';
import { useToast } from '../components/ToastContext';
import { CLINICAL_PRESETS, formatRelativeTime } from '../data/clinicalPresets';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

const STARTER_ICONS = [FileCheck2, Stethoscope, Activity];

const Home = () => {
  const navigate = useNavigate();
  const { templates, formats, reports, setPendingDraft, settings, updateSettings, user } = useApp();
  const { addToast } = useToast();

  const [note, setNote] = useState('');
  const [templateId, setTemplateId] = useState('');
  const format = formats.find((f) => f.key === settings.formatKey) || formats[0];
  const usable = templates.filter((t) => t.modality === 'ALL' || t.modality === format?.modality);
  const activeTemplateId = usable.some((t) => t._id === templateId) ? templateId : usable[0]?._id || 'default-template';
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);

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
        setNote((prev) => (prev.trimEnd() ? `${prev.trimEnd()} ${chunk}` : chunk));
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
      addToast('Could not start microphone. Check browser permissions.', 'error');
      setIsListening(false);
    }
  };

  const handleSubmit = (overrideTranscript, formatKey = format?.key) => {
    const text = (overrideTranscript ?? note).trim();
    if (!text) return;
    if (listeningRef.current) stopDictation();
    setPendingDraft({
      transcript: text,
      templateId: activeTemplateId,
      formatKey,
      autoGenerate: true,
      ts: Date.now(),
    });
    navigate('/reports');
  };

  const greeting = getGreeting();

  return (
    <div
      className="animate-fade-in"
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: 'clamp(44px, 10vh, 96px) 24px 64px',
        background: 'var(--white)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 720 }}>
        {/* Calm Editorial Greeting */}
        <h1 style={{ fontSize: 32, fontWeight: 700, color: 'var(--ink)', letterSpacing: '-0.025em', marginBottom: 6 }}>
          {greeting}, {user.name}
        </h1>
        <p style={{ fontSize: 15.5, color: 'var(--ink-muted)', marginBottom: 24 }}>
          What report are you drafting today?
        </p>

        {/* Central Composer Box (Exact Nira Page 2 feel) */}
        <div className={`composer-box ${isListening ? 'recording' : ''}`} style={{ marginBottom: 20 }}>
          <textarea
            className="composer-textarea"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey || !e.shiftKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Paste notes or dictate findings — patient name, age, sex, and impressions..."
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginTop: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`chip-btn ${isListening ? 'recording' : ''}`}
                onClick={toggleDictation}
              >
                {isListening ? (
                  <>
                    <span className="ai-wave-bars" aria-hidden="true">
                      <span /><span /><span /><span />
                    </span>
                    <MicOff size={14} /> Stop
                  </>
                ) : (
                  <>
                    <Mic size={14} /> Voice dictate
                  </>
                )}
              </button>

              <select
                aria-label="Study"
                value={format?.key || ''}
                onChange={(e) => updateSettings({ formatKey: e.target.value })}
                className="chip-btn"
              >
                {formats.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
              </select>

              <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                <FileText
                  size={14}
                  style={{ position: 'absolute', left: 10, color: 'var(--ink-muted)', pointerEvents: 'none' }}
                />
                <select
                  aria-label="Choose template"
                  value={activeTemplateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="chip-btn"
                  style={{ paddingLeft: 30, paddingRight: 10, appearance: 'auto' }}
                >
                  {usable.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
              </div>
            </div>

            <button
              type="button"
              className="btn-send"
              disabled={!note.trim()}
              onClick={() => handleSubmit()}
              aria-label="Generate report"
              title="Generate report (Enter)"
            >
              <ArrowUp size={17} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* 3 Clean Starter Cards (Exact Nira Page 2 rhythm) */}
        <div className="home-starter-grid" style={{ marginBottom: 42 }}>
          {CLINICAL_PRESETS.map((preset, idx) => {
            const Icon = STARTER_ICONS[idx % STARTER_ICONS.length];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSubmit(preset.transcript, 'usg-abdomen')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'left',
                  padding: '18px 18px 20px',
                  borderRadius: 'var(--radius-panel)',
                  border: '1px solid var(--line)',
                  background: 'var(--white)',
                  cursor: 'pointer',
                  transition: 'background 0.16s ease, border-color 0.16s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--mist)';
                  e.currentTarget.style.borderColor = 'var(--line-strong)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--white)';
                  e.currentTarget.style.borderColor = 'var(--line)';
                }}
              >
                <Icon size={17} color="var(--pine)" strokeWidth={1.8} style={{ marginBottom: 12 }} />
                <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>
                  {preset.label}
                </div>
                <div style={{ fontSize: 13, color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                  {preset.summary}
                </div>
              </button>
            );
          })}
        </div>

        {/* Continue where you left off */}
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)', marginBottom: 12 }}>
            Continue where you left off
          </h2>

          {reports.length === 0 ? (
            <div
              style={{
                borderTop: '1px solid var(--line)',
                padding: '18px 2px',
                fontSize: 14,
                color: 'var(--ink-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span>No reports drafted yet. Start above or click a sample case to see Medra in action.</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/templates')}
              >
                View templates
              </button>
            </div>
          ) : (
            <div style={{ borderTop: '1px solid var(--line)' }}>
              {reports.slice(0, 5).map((report) => (
                <button
                  key={report._id}
                  type="button"
                  onClick={() => navigate(`/reports?id=${report._id}`)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    padding: '14px 4px',
                    border: 'none',
                    borderBottom: '1px solid var(--line)',
                    background: 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--mist)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <FileText size={16} color="var(--ink-muted)" strokeWidth={1.7} />
                    <span style={{ fontSize: 14.5, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {report.patient_name && report.patient_name !== 'N/A'
                        ? report.patient_name
                        : `${report.modality || 'USG'} report`}
                    </span>
                    <span className="status-badge neutral" style={{ fontSize: 11.5, padding: '2px 7px' }}>
                      {report.modality || 'USG'}
                    </span>
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--ink-muted)', flexShrink: 0 }}>
                    {formatRelativeTime(report.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Home;
