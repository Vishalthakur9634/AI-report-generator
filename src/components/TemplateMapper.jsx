import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { formatTagLabel } from '../data/clinicalPresets';

const ROLES = [
  ['keep', 'Same on every report'],
  ['title', 'Study title'],
  ['findings', 'Finding'],
  ['impression', 'Impression'],
];

/** What the line will look like on every new report. */
const getResult = (block) => {
  if (block.role !== 'keep') return null;
  let text = block.text;
  const parts = [];
  [...block.fields].sort((a, b) => text.indexOf(a.value) - text.indexOf(b.value)).forEach(({ tag, value }) => {
    const at = value ? text.indexOf(value) : text.length;
    if (at === -1) return;
    parts.push(text.slice(0, at), <span key={tag + parts.length} className="tag-chip">{formatTagLabel(tag)}</span>);
    text = text.slice(at + value.length);
  });
  return [...parts, text];
};

/**
 * Lets a person check which lines of an old report are patient details,
 * findings or fixed text before it becomes a template.
 */
const TemplateMapper = ({ analysis, busy, onBack, onSave }) => {
  const [blocks, setBlocks] = useState(analysis.blocks);
  const [checked, setChecked] = useState(false);
  const update = (index, patch) => {
    setBlocks((prev) => prev.map((b) => (b.index === index ? { ...b, ...patch } : b)));
    setChecked(false);
  };
  const updateField = (block, n, patch) =>
    update(block.index, { fields: block.fields.map((f, i) => (i === n ? { ...f, ...patch, start: undefined } : f)) });

  return (
    <div>
      <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginBottom: 14, lineHeight: 1.5 }}>
        Aarogya found these lines in your report. Check what each one is. Coloured lines are replaced for every new patient.
      </p>
      <div style={{ maxHeight: '50vh', overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 'var(--radius-control)' }}>
        {blocks.map((block) => {
          const changes = block.role !== 'keep' || block.fields.length > 0;
          return (
            <div key={block.index} style={{ padding: '10px 12px', borderBottom: '1px solid var(--line)', background: changes ? 'var(--brand-soft)' : 'var(--white)' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {block.text.trim() || <em style={{ color: 'var(--ink-muted)' }}>(empty)</em>}
                </div>
                <select
                  className="input"
                  aria-label={`What is: ${block.text.trim().slice(0, 40)}`}
                  style={{ width: 180, padding: '5px 8px', fontSize: 12.5, flexShrink: 0 }}
                  value={block.role}
                  onChange={(e) => update(block.index, { role: e.target.value, fields: e.target.value === 'keep' ? block.fields : [] })}
                >
                  {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {block.role === 'keep' && block.fields.length > 0 && (
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 6, whiteSpace: 'pre-wrap' }}>
                  <strong>New reports print:</strong> {getResult(block)}
                </div>
              )}
              {block.role === 'keep' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  {block.fields.map((field, n) => (
                    <span key={n} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                      <select className="input" aria-label="Field" style={{ width: 130, padding: '4px 6px', fontSize: 12 }} value={field.tag} onChange={(e) => updateField(block, n, { tag: e.target.value })}>
                        {[...analysis.field_tags, 'impression'].map((tag) => <option key={tag} value={tag}>{formatTagLabel(tag)}</option>)}
                      </select>
                      <input className="input" aria-label="Text to replace" style={{ width: 170, padding: '4px 8px', fontSize: 12 }} value={field.value} onChange={(e) => updateField(block, n, { value: e.target.value })} />
                      <button type="button" className="icon-btn" style={{ width: 26, height: 26 }} aria-label="Remove field" onClick={() => update(block.index, { fields: block.fields.filter((_, i) => i !== n) })}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '3px 8px', fontSize: 12 }}
                    onClick={() => update(block.index, { fields: [...block.fields, { tag: 'patient_name', value: block.text.split(':').pop().trim() }] })}
                  >
                    <Plus size={12} /> Patient detail
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {analysis.header_text.length > 0 && (
        <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 12 }}>
          The page header and footer stay the same: “{analysis.header_text.join(' / ').slice(0, 300)}”
        </p>
      )}
      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, margin: '14px 0 18px', cursor: 'pointer' }}>
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ marginTop: 4 }} />
        I checked that no old patient details are left in the white lines or after “New reports print”. That text appears on every report.
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={onBack}>Back</button>
        <button type="button" className="btn btn-primary" disabled={!checked || busy} onClick={() => onSave(blocks)}>
          {busy ? 'Saving…' : 'Create template'}
        </button>
      </div>
    </div>
  );
};

export default TemplateMapper;
