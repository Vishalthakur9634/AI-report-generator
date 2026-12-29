import React, { useState } from 'react';
import { useApp } from './AppContext';
import Field from './Field';
import Modal from './Modal';

/** Corrects the study or template that was chosen by mistake. */
const StudyModal = ({ report, busy, onSave, onClose }) => {
  const { formats, templates } = useApp();
  const [formatKey, setFormatKey] = useState(report.format_key);
  const [templateId, setTemplateId] = useState(report.template_id);
  const format = formats.find((f) => f.key === formatKey);
  const usable = templates.filter((t) => t.modality === 'ALL' || t.modality === format?.modality);
  // The report may use a template that was deleted since. It can stay as it is
  const options = formatKey === report.format_key && !usable.some((t) => t._id === report.template_id)
    ? [{ _id: report.template_id, name: report.template_name }, ...usable]
    : usable;
  const chosen = options.some((t) => t._id === templateId) ? templateId : options[0]?._id;
  const canChangeStudy = report.status === 'registered';

  const submit = (e) => {
    e.preventDefault();
    onSave({ format_key: formatKey, ...(chosen !== report.template_id && { template_id: chosen }) });
  };
  return (
    <Modal title="Change study or template" onClose={onClose}>
      <form onSubmit={submit}>
        <Field
          as="select" label="Study" value={formatKey} disabled={!canChangeStudy} onChange={(e) => setFormatKey(e.target.value)}
          hint={canChangeStudy ? undefined : 'The findings are already written for this study, so it cannot change.'}
        >
          {formats.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
        </Field>
        <Field as="select" label="Template" value={chosen} onChange={(e) => setTemplateId(e.target.value)}>
          {options.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
        </Field>
        <footer>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || (formatKey === report.format_key && chosen === report.template_id)}>Save</button>
        </footer>
      </form>
    </Modal>
  );
};

export default StudyModal;
