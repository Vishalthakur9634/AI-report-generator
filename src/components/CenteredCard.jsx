import React from 'react';

const CenteredCard = ({ title, text, children }) => (
  <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: 'var(--mist)' }}>
    <div style={{ width: '100%', maxWidth: 400, padding: 28, background: 'var(--white)', border: '1px solid var(--line)', borderRadius: 'var(--radius-panel)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <span className="medra-logo-mark" />
        <span style={{ fontWeight: 700, fontSize: 17 }}>Medra</span>
      </div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{title}</h1>
      <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 20 }}>{text}</p>
      {children}
    </div>
  </div>
);

export default CenteredCard;
