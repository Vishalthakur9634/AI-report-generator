import React from 'react';
import { getPatientName } from '../data/reportStatus';
import Modal from './Modal';

const DeleteModal = ({ report, busy, onDelete, onClose }) => {
  const isRegistered = report.status === 'registered';
  return (
    <Modal title={isRegistered ? 'Cancel this registration?' : 'Delete this report?'} onClose={onClose}>
      <p>
        {isRegistered
          ? <><strong>{getPatientName(report)}</strong> is removed from the list of patients who wait for a report.</>
          : <>The {report.format_name} report of <strong>{getPatientName(report)}</strong> is deleted with its notes and findings.</>}
        {' '}You cannot undo this.
      </p>
      <footer>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Keep it</button>
        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={onDelete}>{isRegistered ? 'Cancel registration' : 'Delete report'}</button>
      </footer>
    </Modal>
  );
};

export default DeleteModal;
