import React from 'react';
import { AlertCircle } from 'lucide-react';

/** What the notes do not cover. It is never presented as normal until the doctor says so. */
const MissingFindings = ({ report, format, getLabel, canMark, isEditable, busy, onMark }) => {
  const canFill = (key) => format?.sections.some((s) => s.key === key && !s.ask);
  const fillable = canMark ? report.needs_review.filter(canFill) : [];
  const others = report.needs_review.filter((key) => !fillable.includes(key));

  return (
    <div className="callout-error missing-findings" role="alert">
      <AlertCircle size={17} color="var(--brick)" />
      <div>
        <strong>Review before signing.</strong> The notes do not cover
        {others.length > 0 && `: ${others.map(getLabel).join(', ')}.`}
        {others.length > 0 && isEditable && ' Dictate this in the box below, or click Edit.'}
        {others.length > 0 && fillable.length > 0 && ' If you checked these and they are normal, mark them:'}
        {others.length === 0 && ' these findings. Dictate them in the box below, click Edit, or mark what you checked as normal:'}
        {fillable.length > 0 && (
          <div className="button-row">
            {fillable.map((key) => (
              <button key={key} type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onMark([key], `${getLabel(key)} is marked as normal.`)}>
                {getLabel(key)} normal
              </button>
            ))}
            {fillable.length > 1 && (
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onMark(fillable, `${fillable.length} findings are marked as normal.`)}>
                All {fillable.length} normal
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MissingFindings;
