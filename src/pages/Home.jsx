import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, FileText } from 'lucide-react';
import { useApp } from '../components/AppContext';
import DictateButton from '../components/DictateButton';
import SetupSteps from '../components/SetupSteps';
import WorkQueue from '../components/WorkQueue';
import { CLINICAL_PRESETS } from '../data/clinicalPresets';
import { joinPhrase, useDictation } from '../hooks/useDictation';
import { useLeaveWarning } from '../hooks/useLeaveWarning';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

const Home = () => {
  const navigate = useNavigate();
  const { templates, templatesLoading, formats, reports, summary, setPendingDraft, settings, updateSettings, unsaved, user } = useApp();

  const [note, setNote] = useState(() => unsaved.read('new').notes || '');
  const [templateId, setTemplateId] = useState('');
  const format = formats.find((f) => f.key === settings.formatKey) || formats[0];
  const usable = templates.filter((t) => t.modality === 'ALL' || t.modality === format?.modality);
  const activeTemplateId = usable.some((t) => t._id === templateId) ? templateId : usable[0]?._id || 'default-template';
  const addPhrase = useCallback((phrase) => setNote((prev) => joinPhrase(prev, phrase)), []);
  const { isListening, interim, toggle, cut } = useDictation(settings.dictationLang, addPhrase);

  // The same unsent notes are shown here and under New report, also after a reload
  useEffect(() => unsaved.write('new', { notes: note }), [unsaved, note]);
  useLeaveWarning(Boolean(note.trim()));

  const handleSubmit = (overrideTranscript, formatKey = format?.key) => {
    const text = (overrideTranscript ?? joinPhrase(note, cut())).trim();
    if (!text) return;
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
      <p>Speak or type your findings to start a report, or <Link to="/register">register a patient</Link> first.</p>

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
        {interim && <p className="interim">{interim}</p>}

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
            <DictateButton isListening={isListening} onClick={toggle} />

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
            disabled={!note.trim() && !interim}
            onClick={() => handleSubmit()}
            aria-label="Generate report"
            title="Generate report (Enter)"
          >
            <ArrowUp size={17} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {reports.length > 0 && <WorkQueue />}

      {summary && reports.length > 0 && (
        <nav className="work-strip" aria-label="Open work">
          {[
            ['urgent', 'Urgent, not informed'],
            ['late', 'Late'],
            ['registered', 'To report'],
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

      <SetupSteps />

      {reports.length === 0 && !templatesLoading && <section>
        <div className="section-head"><h2>Try a sample case</h2></div>
        <div className="sample-list">
          {CLINICAL_PRESETS.map((preset) => (
            <button key={preset.id} type="button" onClick={() => handleSubmit(preset.transcript, 'usg-abdomen')}>
              <strong>{preset.label}</strong>
              <small>{preset.summary}</small>
            </button>
          ))}
        </div>
      </section>}
    </div>
  );
};

export default Home;
