import React, { useState } from 'react';
import { Copy, MessageCircle, Printer, X } from 'lucide-react';
import { useApp } from './AppContext';
import { useToast } from './ToastContext';
import { formatDate } from '../data/reportStatus';

const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);

/** Gives a signed report to the patient: a private link for WhatsApp, or a printed copy. */
const DeliverModal = ({ report, onReport, onClose }) => {
  const { centerApi } = useApp();
  const { addToast } = useToast();
  const [phone, setPhone] = useState(report.phone ? `+${report.phone}` : '');
  const [agreed, setAgreed] = useState(report.share_consent);
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const call = (path, method, body) => centerApi(`/reports/${report._id}${path}`, { method, body });

  const createLink = (e) => {
    e.preventDefault();
    run(async () => {
      const { report: updated, ...created } = await call('/link', 'POST', { phone, consent: agreed, version: report.version });
      setLink(created);
      onReport(updated);
    });
  };
  const stopLinks = () => run(async () => {
    onReport(await call('/link', 'DELETE'));
    setLink(null);
    addToast('Patient links stopped.', 'success');
  });
  const markPrinted = () => run(async () => {
    onReport(await call('/deliver', 'POST', { version: report.version }));
    addToast('Marked as given to the patient.', 'success');
    onClose();
  });
  const copyLink = () => navigator.clipboard.writeText(link.url)
    .then(() => addToast('Link copied.', 'success'))
    .catch(() => addToast('Could not access clipboard.', 'error'));

  return (
    <div className="modal-overlay no-print" onClick={onClose}>
      <div className="modal-card" role="dialog" aria-label="Give to patient" style={{ maxWidth: 480, padding: 26 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ fontSize: 19, fontWeight: 600 }}>Give to {report.patient_name}</h3>
          <button type="button" className="icon-btn" style={{ width: 30, height: 30, border: 'none' }} onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>

        <h4 style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>Send on WhatsApp</h4>
        <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginBottom: 12 }}>
          Anyone who has this link can read the report for 7 days, so check the number carefully.
        </p>
        {link ? (
          <>
            <input className="input" aria-label="Patient link" readOnly value={link.url} onFocus={(e) => e.target.select()} style={{ fontSize: 13 }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <a className="btn btn-primary btn-sm" href={link.whatsapp_url} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Open WhatsApp</a>
              <button type="button" className="btn btn-secondary btn-sm" onClick={copyLink}><Copy size={14} /> Copy link</button>
            </div>
          </>
        ) : (
          <form onSubmit={createLink} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              className="input" type="tel" required aria-label="Patient's mobile number" placeholder="Patient's mobile number"
              style={{ flex: '1 1 200px', width: 'auto' }} value={phone} onChange={(e) => setPhone(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !agreed}>Create link</button>
            <label className="check">
              <input type="checkbox" checked={agreed} disabled={report.share_consent} onChange={(e) => setAgreed(e.target.checked)} />
              <span>The patient agreed to get the report on WhatsApp</span>
            </label>
          </form>
        )}
        {isLocal && (
          <p className="callout-info" style={{ marginTop: 12 }}>
            The site is running on this computer, so the link will not open on the patient's phone until the site is put online.
          </p>
        )}
        {report.active_links > 0 && (
          <p style={{ marginTop: 12, fontSize: 13.5, color: 'var(--ink-muted)' }}>
            {report.opened_at ? `Opened by the patient on ${formatDate(report.opened_at)}.` : 'The patient has not opened it yet.'}{' '}
            <button type="button" className="text-btn" disabled={busy} onClick={stopLinks}>Stop all links</button>
          </p>
        )}

        <hr style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '20px 0' }} />
        <h4 style={{ fontSize: 15, fontWeight: 600, marginBottom: 10 }}>Give a printed copy</h4>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={markPrinted}>Mark as given</button>
        </div>
      </div>
    </div>
  );
};

export default DeliverModal;
