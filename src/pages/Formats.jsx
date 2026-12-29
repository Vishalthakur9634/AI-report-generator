import React, { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { useApp } from '../components/AppContext';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/ToastContext';

const FormatEditor = ({ format }) => {
  const { centerApi, refreshFormats, canSign } = useApp();
  const { addToast } = useToast();
  const [sections, setSections] = useState(format.sections);
  const [impression, setImpression] = useState(format.normal_impression);
  const [busy, setBusy] = useState(false);

  const run = async (options, message) => {
    setBusy(true);
    try {
      await centerApi(`/formats/${format.key}`, options);
      await refreshFormats();
      addToast(message, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className={format.approved_by ? 'callout-info' : 'callout-warn'} style={{ marginBottom: 18, fontSize: 13.5 }}>
        {format.approved_by
          ? `Approved by ${format.approved_by} on ${new Date(format.approved_at).toLocaleDateString('en-GB')}.`
          : 'This is sample wording. A doctor should check it before it is used for real patients.'}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sections.map((section, i) => (
          <label key={section.key} style={{ fontSize: 13, fontWeight: 500 }}>
            {section.label}{section.sex && <span style={{ color: 'var(--ink-muted)' }}> ({section.sex.toLowerCase()} patients)</span>}
            <textarea
              className="input"
              rows={2}
              readOnly={!canSign}
              style={{ marginTop: 5, resize: 'vertical', fontWeight: 400 }}
              value={section.normal}
              onChange={(e) => setSections(sections.map((s, n) => (n === i ? { ...s, normal: e.target.value } : s)))}
            />
            {section.ask && <small style={{ color: 'var(--ink-muted)', fontSize: 13, fontWeight: 400 }}>“Rest normal” never fills this in. The doctor must say it each time.</small>}
          </label>
        ))}
        <label style={{ fontSize: 13, fontWeight: 500 }}>
          Impression when everything is normal
          <input className="input" readOnly={!canSign} style={{ marginTop: 5, fontWeight: 400 }} value={impression} onChange={(e) => setImpression(e.target.value)} />
        </label>
      </div>
      {canSign ? (
        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run({ method: 'PUT', body: { sections, normal_impression: impression } }, 'Wording saved and approved.')}>
            <Check size={14} /> Save and approve
          </button>
          {format.approved_by && (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run({ method: 'DELETE' }, 'Sample wording restored.')}>
              <RotateCcw size={14} /> Restore sample wording
            </button>
          )}
        </div>
      ) : (
        <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 14 }}>Only doctors and admins can change this wording.</p>
      )}
    </div>
  );
};

const Formats = () => {
  const { formats, activeCenter } = useApp();
  const [selected, setSelected] = useState('');
  const format = formats.find((f) => f.key === selected) || formats[0];

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Normal wording"
        text={`When a doctor says an organ, or “the rest”, is normal, ${activeCenter.name} reports use this exact text.`}
      />
      <div className="page-body">
      {format && (
        <>
          <select className="input" aria-label="Study" style={{ marginBottom: 18 }} value={format.key} onChange={(e) => setSelected(e.target.value)}>
            {formats.map((f) => <option key={f.key} value={f.key}>{f.name}{f.approved_by ? ' (approved)' : ''}</option>)}
          </select>
          <FormatEditor key={`${format.key}-${format.approved_at}`} format={format} />
        </>
      )}
      </div>
    </div>
  );
};

export default Formats;
