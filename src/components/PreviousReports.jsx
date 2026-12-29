import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from './AppContext';
import { formatDate } from '../data/reportStatus';

/** Earlier signed reports of the same patient, next to the current text. */
const PreviousReports = ({ report }) => {
  const { centerApi } = useApp();
  const [earlier, setEarlier] = useState([]);

  useEffect(() => {
    let current = true;
    centerApi(`/reports/${report._id}/history`).then((list) => current && setEarlier(list)).catch(() => {});
    return () => { current = false; };
  }, [centerApi, report._id, report.patient_name, report.patient_id]);

  if (earlier.length === 0) return null;
  return (
    <section className="previous-reports">
      <h3>Earlier reports</h3>
      {earlier.map((old) => {
        const changed = old.format_key === report.format_key
          ? report.sections.filter((s) => old.findings[s.key] && old.findings[s.key] !== report.preview_data[s.key])
          : [];
        return (
          <details key={old._id}>
            <summary>
              <strong>{old.format_name}</strong> · {formatDate(old.signed_at)}
            </summary>
            {!old.same_id && (
              <p className="callout-error" style={{ marginTop: 10 }}>
                Found by name only ({old.patient_name}, {old.age}, {old.sex}). Check that this is the same person.
              </p>
            )}
            <p style={{ margin: '10px 0' }}><strong>Impression then:</strong> {old.impression.map((line) => line.replace(/\.$/, '')).join('; ')}</p>
            {changed.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead><tr><th>Changed</th><th>Then</th><th>Now</th></tr></thead>
                  <tbody>
                    {changed.map((s) => (
                      <tr key={s.key}><th>{s.label}</th><td>{old.findings[s.key]}</td><td>{report.preview_data[s.key]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Link to={`/studio?id=${old._id}`}>Open this report</Link>
          </details>
        );
      })}
    </section>
  );
};

export default PreviousReports;
