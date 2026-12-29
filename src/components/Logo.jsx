import React from 'react';

/** An "A" shaped like an ultrasound scan fan, with an echo line as its crossbar. */
export const LogoMark = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
    <rect width="64" height="64" rx="17" fill="var(--logo-ground, #3442b0)" />
    <path d="M14.5 50 32 14l17.5 36" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M21.5 38.5a27 27 0 0 0 21 0" stroke="#ffd04a" strokeWidth="6" />
  </svg>
);

const Logo = ({ size = 32, fontSize = 21 }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <LogoMark size={size} />
    <span className="wordmark" style={{ fontSize }}>Aarogya</span>
  </span>
);

export default Logo;
