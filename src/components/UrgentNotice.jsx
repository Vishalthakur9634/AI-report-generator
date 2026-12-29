import React, { useState } from 'react';
import { Siren } from 'lucide-react';
import { useApp } from './AppContext';
import { formatDate } from '../data/reportStatus';

/** An urgent finding, and the record of who was told about it. */
const UrgentNotice = ({ report, busy, onChange }) => {
  const { canSign } = useApp();
  const [name, setName] = useState(report.ref_by && report.ref_by !== 'N/A' ? report.ref_by : '');
  const reasons = report.urgent_reasons.join(', ');

  if (report.informed_at) {
    return (
      <div className="callout-info">
        <strong>Urgent{reasons && `: ${reasons}`}.</strong> {report.informed_to} was informed by {report.informed_by} on {formatDate(report.informed_at)}.
      </div>
    );
  }
  return (
    <div className="callout-error" role="alert">
      <div style={{ display: 'flex', gap: 10 }}>
        <Siren size={18} color="var(--brick)" style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong style={{ color: 'var(--brick)' }}>Urgent{reasons && `: ${reasons}`}.</strong>{' '}
          Tell the referring doctor now, then write down who you told.
        </div>
      </div>
      <form
        style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}
        onSubmit={(e) => { e.preventDefault(); onChange('/inform', { to: name }, 'Saved who was informed.'); }}
      >
        <input
          className="input" aria-label="Person you informed" placeholder="Person you informed" required maxLength={100}
          style={{ flex: '1 1 180px', width: 'auto', padding: '7px 10px', fontSize: 13.5 }}
          value={name} onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>I informed them</button>
        {canSign && (
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onChange('/urgent', { urgent: false }, 'Urgent mark removed.')}>
            Not urgent
          </button>
        )}
      </form>
    </div>
  );
};

export default UrgentNotice;
