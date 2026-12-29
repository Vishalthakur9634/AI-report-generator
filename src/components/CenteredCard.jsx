import React from 'react';
import Logo from './Logo';
import ScanFan from './ScanFan';

/** Login, first-time setup and loading screens: brand on one side, form on the other. */
const CenteredCard = ({ title, text, tagline = 'Speak or type your findings. Get a report ready to check and sign.', children }) => (
  <div className="welcome">
    <div className="welcome-brand">
      <Logo size={40} fontSize={27} />
      <ScanFan className="welcome-scan" fit="meet" />
      <p>{tagline}</p>
    </div>
    <main className="welcome-form">
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
        {children}
      </div>
    </main>
  </div>
);

export default CenteredCard;
