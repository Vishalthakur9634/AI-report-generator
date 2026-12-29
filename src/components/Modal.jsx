import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** A dialog that closes with Escape, the X or a click next to it. */
const Modal = ({ title, onClose, maxWidth = 480, children }) => {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Outside the page, because an animated parent would keep the dialog inside its own column
  return createPortal(
    <div className="modal-overlay no-print" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card modal-body" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth }}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
};

export default Modal;
