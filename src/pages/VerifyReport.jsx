import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, TriangleAlert } from 'lucide-react';
import CenteredCard from '../components/CenteredCard';
import { formatDate, MEDICAL_REGISTER_URL } from '../data/reportStatus';
import { api } from '../services/api';

const Answer = ({ code }) => {
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    let current = true;
    api(`/public/verify/${encodeURIComponent(code)}`)
      .then((data) => current && setAnswer(data))
      .catch((err) => current && setAnswer({ error: err.message }));
    return () => { current = false; };
  }, [code]);

  if (!answer) return <p className="list-note">Checking…</p>;
  if (answer.error) return <div className="callout-error" role="alert">{answer.error}</div>;
  if (answer.status === 'replaced') {
    return (
      <div className="callout-error" role="alert">
        <strong><TriangleAlert size={16} /> This copy is out of date.</strong> {answer.center_name} changed the report after this copy was made. Ask them for the latest one.
      </div>
    );
  }
  return (
    <div className="callout-info" role="status">
      <strong><BadgeCheck size={16} color="var(--brand)" /> {answer.center_name} issued a report with this code.</strong>
      <dl className="verify-details">
        <dt>Study</dt><dd>{answer.study}</dd>
        <dt>Patient</dt><dd>{answer.patient}</dd>
        <dt>Signed by</dt><dd>{[answer.signed_by, answer.qualification].filter(Boolean).join(', ')}</dd>
        {answer.registration_no && <><dt>Reg. No.</dt><dd>{answer.registration_no}</dd></>}
        <dt>Signed on</dt><dd>{formatDate(answer.signed_at)}</dd>
        {answer.version > 1 && <><dt>Version</dt><dd>{answer.version}, corrected after an earlier version was signed</dd></>}
      </dl>
      These details must match your copy. To check the findings themselves, ask the center.
      {answer.registration_no && <> You can look up the doctor in the <a className="text-btn" href={MEDICAL_REGISTER_URL} target="_blank" rel="noreferrer">Indian Medical Register</a>.</>}
    </div>
  );
};

/** Public page behind the QR code on a signed report. */
const VerifyReport = () => {
  const { code } = useParams();
  const navigate = useNavigate();
  const [typed, setTyped] = useState(code || '');

  return (
    <CenteredCard title="Check a report" text="Type the 12-character code printed at the bottom of the report." tagline="See if a printed report is real and up to date.">
      <form
        onSubmit={(e) => { e.preventDefault(); navigate(`/verify/${encodeURIComponent(typed.trim())}`); }}
        style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}
      >
        <input
          className="input mono" required aria-label="Report code" placeholder="ABCD-EFGH-JKLM" autoComplete="off"
          style={{ flex: '1 1 200px', width: 'auto', textTransform: 'uppercase' }} value={typed} onChange={(e) => setTyped(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">Check</button>
      </form>
      {code && <Answer key={code} code={code} />}
    </CenteredCard>
  );
};

export default VerifyReport;
