import React from 'react';
import { Check } from 'lucide-react';
import { STAGES } from '../data/reportStatus';

/** Shows how far a report has come. */
const ReportStages = ({ status }) => {
  const current = STAGES.findIndex((stage) => stage.status === status);
  return (
    <ol className="report-stages" aria-label="Report progress">
      {STAGES.map(({ status: key, step }, i) => {
        const isDone = i < current || key === 'delivered' && status === 'delivered';
        return (
          <li key={key} className={isDone ? 'done' : i === current ? 'current' : ''} aria-current={i === current ? 'step' : undefined}>
            <span>{isDone ? <Check size={11} strokeWidth={3} /> : i + 1}</span>
            {step}
          </li>
        );
      })}
    </ol>
  );
};

export default ReportStages;
