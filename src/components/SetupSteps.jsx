import React from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { useApp } from './AppContext';

const STANDARD_TEMPLATE = 'default-template';

/** What a new center still has to do before its first signed report. It goes away when everything is done. */
const SetupSteps = () => {
  const { user, activeCenter, isAdmin, canSign, templates, templatesLoading, formats, settings, updateSettings } = useApp();
  const hidden = settings.hiddenSetup || [];
  const steps = [
    { title: 'Add your registration number', text: 'You need it to sign reports.', to: '/settings', done: Boolean(user.registration_no) },
    ...(isAdmin ? [
      { title: 'Complete the letterhead', text: 'Address and phone number of the center.', to: '/settings', done: Boolean(activeCenter.addressLine1 && activeCenter.phone1) },
      { title: 'Approve the normal wording', text: 'Used when the doctor says “rest normal”.', to: '/formats', done: formats.some((f) => f.approved_by) },
      { title: 'Add your own report design', text: 'Optional. Upload an old PDF or Word report, and new ones look like it.', to: '/templates', done: templates.some((t) => t._id !== STANDARD_TEMPLATE) },
    ] : []),
  ];
  if (!canSign || templatesLoading || hidden.includes(activeCenter.id) || steps.every((step) => step.done)) return null;

  return (
    <section className="setup-steps">
      <div className="section-head">
        <h2>Set up your center</h2>
        <button type="button" className="icon-btn" aria-label="Hide these steps" title="Hide" onClick={() => updateSettings({ hiddenSetup: [...hidden, activeCenter.id] })}>
          <X size={15} />
        </button>
      </div>
      <ol>
        {steps.map(({ title, text, to, done }) => (
          <li key={title} className={done ? 'done' : undefined}>
            <span {...(done && { role: 'img', 'aria-label': 'Done' })}>{done && <Check size={13} />}</span>
            {done ? <strong>{title}</strong> : <div><Link to={to}>{title}</Link><small>{text}</small></div>}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default SetupSteps;
