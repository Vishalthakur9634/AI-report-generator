import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApp } from '../components/AppContext';
import Field from '../components/Field';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/ToastContext';
import { formatDate, isUltrasound } from '../data/reportStatus';

const EMPTY = {
  patient_name: '', patient_id: '', age: '', sex: '', phone: '', ref_by: '', template_id: '', pregnant: '', priority: false, share_consent: false,
};

/** The front desk enters a patient once, before the scan. The doctor then only dictates findings. */
const Register = () => {
  const { centerApi, formats, templates, settings, updateSettings, refreshReports } = useApp();
  const { addToast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState([]);
  const [referrers, setReferrers] = useState([]);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  const ageRef = useRef(null);

  const format = formats.find((f) => f.key === settings.formatKey) || formats[0];
  const usable = templates.filter((t) => t.modality === 'ALL' || t.modality === format?.modality);
  const templateId = usable.some((t) => t._id === form.template_id) ? form.template_id : usable[0]?._id || 'default-template';
  const asksPregnancy = isUltrasound(format) && !format.pregnancy && form.sex === 'Female';

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const bind = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value) });

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      if (search.trim().length < 2) setFound([]);
      else centerApi(`/reports/patients?q=${encodeURIComponent(search.trim())}`).then((list) => current && setFound(list)).catch(() => {});
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [centerApi, search]);

  useEffect(() => {
    let current = true;
    centerApi('/reports/referrers').then((names) => current && setReferrers(names)).catch(() => {});
    return () => { current = false; };
  }, [centerApi]);

  // The age is asked again, because it changes between visits
  const choose = ({ patient_name, patient_id, sex, phone }) => {
    setForm({ ...EMPTY, patient_name, patient_id, phone, sex: ['Male', 'Female', 'Other'].includes(sex) ? sex : '' });
    setSearch('');
    setFound([]);
    ageRef.current?.focus();
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const report = await centerApi('/reports/register', {
        method: 'POST',
        body: {
          ...form, format_key: format.key, template_id: templateId,
          pregnant: asksPregnancy ? form.pregnant === 'yes' : undefined,
          share_consent: form.share_consent && Boolean(form.phone.trim()),
        },
      });
      setSaved(report);
      setForm(EMPTY);
      addToast(`${report.patient_name} is registered.`, 'success');
      refreshReports();
      nameRef.current?.focus();
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader title="Register a patient" text="Enter the details once at the front desk. The doctor then opens the patient and only dictates the findings." />
      <div className="page-body register">
        {saved && (
          <div className="callout-info" role="status">
            <strong>{saved.patient_name}</strong> is registered with ID <strong>{saved.patient_id}</strong> for {saved.format_name}. The report is due by {formatDate(saved.due_at)}.
            {saved.needs_form_f && ' This scan needs Form F: fill it in before the scan, and let the woman sign it.'}{' '}
            <Link to={`/studio?id=${saved._id}`}>{saved.needs_form_f ? 'Fill Form F' : 'Open the report'}</Link>
          </div>
        )}

        <div className="patient-search">
          <label className="search-box">
            <Search size={16} aria-hidden="true" />
            <input
              className="input" type="search" aria-label="Find a patient who came before" placeholder="Came before? Search name, ID or mobile"
              value={search} onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {found.length > 0 && (
            <ul>
              {found.map((patient) => (
                <li key={`${patient.patient_id}-${patient.patient_name}`}>
                  <button type="button" onClick={() => choose(patient)}>
                    <strong>{patient.patient_name}</strong>
                    <small>{[patient.patient_id, patient.age, patient.sex, patient.phone && `+${patient.phone}`, `last visit ${formatDate(patient.last_visit)}`].filter((v) => v && v !== 'N/A').join(' · ')}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={submit}>
          <div className="form-grid">
            <Field label="Patient name" required maxLength={100} autoComplete="off" ref={nameRef} {...bind('patient_name')} />
            <Field label="Patient ID" maxLength={40} autoComplete="off" placeholder="Empty: the next number is used" {...bind('patient_id')} />
            <Field label="Age" required maxLength={20} placeholder="e.g. 34, or 5 months" ref={ageRef} {...bind('age')} />
            <Field as="select" label="Sex" required {...bind('sex')}>
              <option value="" disabled>Choose</option>
              <option>Female</option><option>Male</option><option>Other</option>
            </Field>
            <Field label="Mobile number" type="tel" maxLength={30} autoComplete="off" {...bind('phone')} />
            <Field label="Referring doctor" maxLength={100} autoComplete="off" list="referrers" {...bind('ref_by')} />
            <Field as="select" label="Study" required value={format?.key || ''} onChange={(e) => updateSettings({ formatKey: e.target.value })}>
              {formats.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
            </Field>
            <Field as="select" label="Template" value={templateId} onChange={(e) => set('template_id', e.target.value)}>
              {usable.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </Field>
            {asksPregnancy && (
              <Field as="select" label="Is the patient pregnant?" required hint="Every ultrasound of a pregnant woman needs Form F." {...bind('pregnant')}>
                <option value="" disabled>Choose</option>
                <option value="no">No</option><option value="yes">Yes</option>
              </Field>
            )}
          </div>
          <datalist id="referrers">{referrers.map((name) => <option key={name} value={name} />)}</datalist>
          <label className="check">
            <input type="checkbox" checked={form.priority} onChange={(e) => set('priority', e.target.checked)} />
            <span>Emergency: report this patient first</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={form.share_consent} disabled={!form.phone.trim()} onChange={(e) => set('share_consent', e.target.checked)} />
            <span>The patient agreed to get the report as a private link on WhatsApp</span>
          </label>
          {error && <div className="callout-error" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={busy || !format}>Register patient</button>
        </form>
      </div>
    </div>
  );
};

export default Register;
