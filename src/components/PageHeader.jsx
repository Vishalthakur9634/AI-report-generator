import React from 'react';

const PageHeader = ({ title, text, action }) => (
  <header className="page-header">
    <div>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
    {action}
  </header>
);

export default PageHeader;
