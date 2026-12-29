import React, { useEffect, useState } from 'react';
import { ClipboardList, Download } from 'lucide-react';
import { isSigned } from '../data/reportStatus';
import { saveBlob } from '../services/api';
import { getChanges } from '../services/unsaved';
import { useApp } from './AppContext';
import Field from './Field';
import Modal from './Modal';
import { useToast } from './ToastContext';

const toNumber = (value) => (value === '' ? null : Number(value));

const FormFModal = ({ report, busy, onSave, onClose }) => {
  const { centerApi, unsaved } = useApp();
  const draftKey = `${report._id}:form-f`; // a click next to the form must not lose what is typed
  const signed = isSigned(report);
  const [form, setForm] = useState(() => ({ ...report.form_f, ...(!signed && unsaved.read(draftKey).changes) }));
  const [indications, setIndications] = useState([]);

  useEffect(() => {
    let current = true;
    centerApi(`/reports/${report._id}/form-f`).then((data) => current && setIndications(data.indications)).catch(() => {});
    return () => { current = false; };
  }, [centerApi, report._id]);

  const set = (key, value) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (!signed) unsaved.write(draftKey, { changes: getChanges(report.form_f || {}, next) });
  };
  const cancel = () => {
    unsaved.write(draftKey);
    onClose();
  };
  const bind = (key) => ({ value: form[key] ?? '', onChange: (e) => set(key, e.target.value) });
  const bindCount = (key) => ({ type: 'number', min: 0, max: 20, value: form[key] ?? '', onChange: (e) => set(key, toNumber(e.target.value)) });
  const chosen = form.indications || [];
  const toggle = (n) => set('indications', chosen.includes(n) ? chosen.filter((x) => x !== n) : [...chosen, n]);

  return (
    <Modal title={`Form F for ${report.patient_name}`} maxWidth={680} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
        {signed ? (
          <>
            <p>The report is signed, so only the person who got the result can be changed.</p>
            <div className="form-grid">
              <Field label="15. Result given to" required maxLength={100} {...bind('conveyed_to')} />
              <Field label="Date" type="date" required {...bind('conveyed_on')} />
            </div>
          </>
        ) : (
          <>
            <p>You can save an incomplete form and finish it later. It must be complete before the doctor signs.</p>
            <div className="form-grid">
              <Field label="4(a). Living sons" {...bindCount('sons')} />
              <Field label="Age of each son" placeholder="e.g. 6 years, 8 months" maxLength={200} disabled={!form.sons} {...bind('sons_ages')} />
              <Field label="4(b). Living daughters" {...bindCount('daughters')} />
              <Field label="Age of each daughter" placeholder="e.g. 4 years" maxLength={200} disabled={!form.daughters} {...bind('daughters_ages')} />
              <Field label="5. Husband's, father's or mother's name" maxLength={100} {...bind('guardian_name')} />
              <Field label="8. Last period or weeks of pregnancy" placeholder="e.g. 24 weeks 3 days" maxLength={100} {...bind('lmp_or_weeks')} />
              <Field wide as="textarea" rows={2} label="6. Full address of the patient" maxLength={400} {...bind('address')} />
              <Field
                wide as="textarea" rows={2} label="7. Referring doctor, with full address" maxLength={400} disabled={form.self_referral}
                hint="Keep the referral slip with the printed form." {...bind('referred_by')}
              />
              <label className="check wide">
                <input type="checkbox" checked={form.self_referral || false} onChange={(e) => set('self_referral', e.target.checked)} />
                <span>Self-referral by the doctor who does the scan (not a patient who asks for a scan)</span>
              </label>
            </div>
            <fieldset className="indications">
              <legend>10. Reason for the scan</legend>
              {indications.map((text, i) => (
                <label key={text} className="check">
                  <input type="checkbox" checked={chosen.includes(i + 1)} onChange={() => toggle(i + 1)} />
                  <span>{i + 1}. {text}</span>
                </label>
              ))}
            </fieldset>
            <div className="form-grid">
              <Field label="12. Woman signed her declaration on" type="date" {...bind('declaration_date')} />
              <Field label="13. Scan done on" type="date" {...bind('procedure_date')} />
              <Field label="11. Any other procedure" placeholder="Leave empty if none" maxLength={200} {...bind('other_procedure')} />
              <Field label="16. Any indication for MTP" placeholder="Write None if there is none" maxLength={300} {...bind('mtp_indication')} />
            </div>
          </>
        )}
        <footer>
          <button type="button" className="btn btn-secondary btn-sm" onClick={cancel}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Form F</button>
        </footer>
      </form>
    </Modal>
  );
};

/** Ultrasound of a pregnant woman: the legal record that belongs to the report. */
const FormF = ({ report, busy, isAlwaysNeeded, onChange }) => {
  const { centerBlob, unsaved } = useApp();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const missing = report.form_f_missing;
  const isComplete = missing.length === 0;

  const download = async () => {
    try {
      saveBlob(await centerBlob(`/reports/${report._id}/form-f/download`), report.filename.replace('Report_', 'Form_F_'));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };
  const save = async (form) => {
    if (!await onChange('/form-f', { form }, 'Form F saved.', 'PUT')) return;
    unsaved.write(`${report._id}:form-f`);
    setOpen(false);
  };

  return (
    <section className={isComplete ? 'callout-info' : 'callout-warn'} aria-label="Form F">
      <strong><ClipboardList size={16} /> {isComplete ? 'Form F is complete.' : 'This scan needs Form F (PCPNDT Act).'}</strong>{' '}
      {isComplete ? 'Print it, let the woman and the doctor sign it, and keep it for two years.' : (
        <details>
          <summary>{missing.length} {missing.length === 1 ? 'detail is' : 'details are'} missing</summary>
          <ul>{missing.map((item) => <li key={item}>{item}</li>)}</ul>
        </details>
      )}
      <div className="button-row">
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setOpen(true)}>{isComplete ? 'Open Form F' : 'Fill Form F'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={download}><Download size={14} /> Download Form F</button>
        {!isAlwaysNeeded && !isSigned(report) && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onChange('/pregnant', { pregnant: false }, 'Form F is not needed.')}>Not pregnant</button>
        )}
      </div>
      {open && <FormFModal report={report} busy={busy} onSave={save} onClose={() => setOpen(false)} />}
    </section>
  );
};

export default FormF;
