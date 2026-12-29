import React, { useState } from 'react';
import { CORRECTION_REASONS } from '../data/reportStatus';
import Field from './Field';
import Modal from './Modal';

/** Asks why a signed report must change, so that a center can see which mistakes repeat. */
const ReopenModal = ({ report, busy, onReopen, onClose }) => {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  return (
    <Modal title="Correct this signed report?" onClose={onClose}>
      <p>
        The report becomes a draft again and {report.status === 'delivered' ? 'the copy the patient has' : 'any printed copy'} will show as out of date.
        After you sign it again, it says that it is a corrected version.
      </p>
      <form onSubmit={(e) => { e.preventDefault(); onReopen({ reason, note: note.trim() || undefined }); }}>
        <Field as="select" label="Why must it change?" required value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="" disabled>Choose a reason</option>
          {Object.entries(CORRECTION_REASONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Field>
        <Field as="textarea" label={reason === 'other' ? 'What happened?' : 'Note (optional)'} rows={2} maxLength={500} required={reason === 'other'} value={note} onChange={(e) => setNote(e.target.value)} />
        <footer>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Reopen</button>
        </footer>
      </form>
    </Modal>
  );
};

export default ReopenModal;
