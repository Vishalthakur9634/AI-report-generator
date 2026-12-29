import React, { useState } from 'react';
import { api } from '../services/api';
import { useApp } from './AppContext';
import Field from './Field';
import { useToast } from './ToastContext';

/** The doctor's own qualification and council registration, printed on every report they sign. */
const DoctorDetails = () => {
  const { user, updateUser, refreshCenters } = useApp();
  const { addToast } = useToast();
  const [form, setForm] = useState({ qualification: user.qualification, registration_no: user.registration_no });
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const isSaved = form.qualification === user.qualification && form.registration_no === user.registration_no;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      updateUser(await api('/auth/me', { method: 'PUT', body: form }));
      await refreshCenters();
      addToast('Your details are saved.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form-grid" onSubmit={save}>
      <Field label="Qualification" required maxLength={100} placeholder="MD (Radiodiagnosis)" {...bind('qualification')} />
      <Field label="Medical council registration number" required maxLength={60} placeholder="e.g. MMC 2011/04/1234" {...bind('registration_no')} />
      <div className="wide"><button type="submit" className="btn btn-secondary" disabled={busy || isSaved}>Save my details</button></div>
    </form>
  );
};

export default DoctorDetails;
