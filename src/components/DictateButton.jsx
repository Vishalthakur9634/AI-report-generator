import React from 'react';
import { Mic, MicOff } from 'lucide-react';

const DictateButton = ({ isListening, onClick }) => (
  <button type="button" className={`chip-btn ${isListening ? 'recording' : ''}`} onClick={onClick}>
    {isListening ? (
      <>
        <span className="ai-wave-bars" aria-hidden="true"><span /><span /><span /><span /></span>
        <MicOff size={14} /> Stop
      </>
    ) : (
      <><Mic size={14} /> Voice dictate</>
    )}
  </button>
);

export default DictateButton;
