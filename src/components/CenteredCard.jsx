import React from 'react';
import Logo from './Logo';

/** Login, first-time setup, loading screens and the public pages. */
const CenteredCard = ({ title, text, tagline = 'Speak or type your findings. Get a report ready to check and sign.', children }) => (
  <div className="welcome">
    <Logo size={34} fontSize={24} />
    <main>
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
    </main>
    <p className="welcome-tagline">{tagline}</p>
  </div>
);

export default CenteredCard;
