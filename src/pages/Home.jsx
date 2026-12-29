import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, Mic, MicOff, FileText } from 'lucide-react';
import { useApp } from '../components/AppContext';
import { useToast } from '../components/ToastContext';
import { CLINICAL_PRESETS, formatRelativeTime } from '../data/clinicalPresets';
import { getPatientName, getStage } from '../data/reportStatus';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

const Home = () => {
  const navigate = useNavigate();
  const { templates, formats, reports, summary, setPendingDraft, settings, updateSettings, user } = useApp();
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
    navigate('/studio');
  };

  const greeting = getGreeting();

  return (
    <div className="home animate-fade-in">
      <h1>{greeting}, {user.name}</h1>
      <p>Speak or type your findings to start a report.</p>

      <div className={`composer-box ${isListening ? 'recording' : ''}`}>
        <textarea
          className="composer-textarea"
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey || !e.shiftKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Patient name, age and sex, then your findings and impression"
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 10,
            marginTop: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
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
                style={{ paddingLeft: 30 }}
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

      {summary && reports.length > 0 && (
        <nav className="work-strip" aria-label="Open work">
          {[
            ['urgent', 'Urgent, not informed'],
            ['draft', 'Drafts'],
            ['review', 'Waiting for doctor'],
            ['final', 'Signed, to give'],
          ].map(([tab, label]) => (
            <Link key={tab} to={`/reports?tab=${tab}`} className={tab === 'urgent' && summary.urgent > 0 ? 'urgent' : ''}>
              <strong>{summary[tab]}</strong> {label}
            </Link>
          ))}
        </nav>
      )}

      {reports.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Recent reports</h2>
            <Link to="/reports">All reports</Link>
          </div>
          <div className="recent-rows">
            {reports.slice(0, 5).map((report) => {
              const stage = getStage(report.status);
              return (
                <Link key={report._id} to={`/studio?id=${report._id}`}>
                  <strong>{getPatientName(report)}</strong>
                  <span>
                    {report.urgent && !report.informed_at && <span className="status-badge error" style={{ marginRight: 6 }}>Urgent</span>}
                    <span className={`status-badge ${stage.badge}`}>{stage.label}</span>
                  </span>
                  <time dateTime={report.createdAt}>{formatRelativeTime(report.createdAt)}</time>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className="section-head"><h2>Try a sample case</h2></div>
        <div className="sample-list">
          {CLINICAL_PRESETS.map((preset) => (
            <button key={preset.id} type="button" onClick={() => handleSubmit(preset.transcript, 'usg-abdomen')}>
              <strong>{preset.label}</strong>
              <small>{preset.summary}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;
