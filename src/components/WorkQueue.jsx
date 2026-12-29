import React from 'react';
import { Link } from 'react-router-dom';
import { formatDue, getPatientName, getStage, isSigned } from '../data/reportStatus';
import { useApp } from './AppContext';

function getDetails(report) {
  if (isSigned(report)) return 'Tell the referring doctor about the urgent finding';
  if (report.return_note) return `Doctor asked: ${report.return_note}`;
  return [report.format_name, report.age, report.sex].filter((v) => v && v !== 'N/A').join(', ');
}

/** What this person should do next, most pressing first. */
const WorkQueue = () => {
  const { queue, canSign } = useApp();
  const { items, total } = queue;
  return (
    <section>
      <div className="section-head">
        <h2>Next for you</h2>
        <Link to="/reports">All reports</Link>
      </div>
      {total === 0 && (
        <p className="list-note">
          {canSign ? 'No patient is waiting for you. New ones appear here when they are registered or sent for signing.' : 'No patient or draft is waiting.'}
        </p>
      )}
      {total > 0 && (
        <div className="recent-rows">
          {items.map((report) => {
            const stage = getStage(report.status);
            return (
              <Link key={report._id} to={`/studio?id=${report._id}`}>
                <span>
                  <strong>{getPatientName(report)}</strong>
                  <small>{getDetails(report)}</small>
                </span>
                <span className="badges">
                  {report.priority && <span className="status-badge error">Emergency</span>}
                  {report.urgent && !report.informed_at && <span className="status-badge error">Urgent</span>}
                  <span className={`status-badge ${stage.badge}`}>{stage.label}</span>
                </span>
                {report.due_at && !isSigned(report) && <time dateTime={report.due_at} className={report.late ? 'late' : undefined}>{formatDue(report.due_at)}</time>}
              </Link>
            );
          })}
        </div>
      )}
      {total > items.length && <p className="queue-more">and {total - items.length} more</p>}
    </section>
  );
};

export default WorkQueue;
