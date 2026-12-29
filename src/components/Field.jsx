import React from 'react';

/** A label with its input, select or textarea. `wide` takes the whole row of a form grid. */
const Field = ({ label, hint, wide = false, as = 'input', children, ...props }) => {
  const Control = as;
  return (
    <label className={`field ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      <Control className="input" {...props}>{children}</Control>
      {hint && <small>{hint}</small>}
    </label>
  );
};

export default Field;
