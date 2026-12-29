import React, { useState } from 'react';
import { useApp } from './AppContext';
import DoctorDetails from './DoctorDetails';
import Modal from './Modal';

/** The last check before a report is signed. */
const SignModal = ({ report, busy, onSign, onClose }) => {
  const { user, activeCenter } = useApp();
  const [declared, setDeclared] = useState(false);
  const { warnings, needs_form_f: needsFormF, form_f_missing: missing } = report;

  if (!user.registration_no) {
    return (
      <Modal title="Add your registration first" onClose={onClose}>
        <p>Your qualification and medical council registration number are printed on every report you sign, so nobody else can sign in your name unnoticed.</p>
        <DoctorDetails />
      </Modal>
    );
  }
  if (activeCenter.role !== 'admin' && !activeCenter.registration_checked) {
    return (
      <Modal title="Your number is not checked yet" onClose={onClose}>
        <p>An admin of {activeCenter.name} must look up <strong>{user.registration_no}</strong> in the medical register, and confirm it in Settings. After that you can sign.</p>
      </Modal>
    );
  }
  if (needsFormF && missing.length > 0) {
    return (
      <Modal title="Form F is not complete" onClose={onClose}>
        <p>The PCPNDT rules need these details before this report can be signed:</p>
        <ul>{missing.map((item) => <li key={item}>{item}</li>)}</ul>
      </Modal>
    );
  }
  return (
    <Modal title="Sign this report?" onClose={onClose}>
      <p>
        By signing, you confirm that you have checked every finding, measurement and side for <strong>{report.patient_name}</strong>.
        It is signed as {user.name}, {user.qualification}, Reg. No. {user.registration_no}.
      </p>
      {warnings.length > 0 && (
        <div className="callout-error">
          <strong>You are also confirming these warnings:</strong>
          <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </div>
      )}
      {needsFormF && (
        <label className="check">
          <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
          <span>I declare that I have neither detected nor disclosed the sex of her foetus to anybody in any manner. This is printed on the report.</span>
        </label>
      )}
      <footer>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
        <button
          type="button" className="btn btn-primary btn-sm" disabled={busy || (needsFormF && !declared)}
          onClick={() => onSign({ confirm_warnings: true, confirm_declaration: declared })}
        >
          I have checked it, sign
        </button>
      </footer>
    </Modal>
  );
};

export default SignModal;
