import React, { useEffect, useRef, useState } from 'react';
import { renderAsync } from 'docx-preview';

/** Shows a real Word file in the page, so the preview is the center's own layout. */
const DocxPreview = ({ load, isDraft = false }) => {
  const containerRef = useRef(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    let current = true;
    const target = document.createElement('div');
    load()
      .then((blob) => renderAsync(blob, target, target, {
        inWrapper: false, renderAltChunks: false, renderComments: false, ignoreLastRenderedPageBreak: true,
      }))
      .then(() => {
        if (!current) return;
        containerRef.current.replaceChildren(target);
        setState('ready');
      })
      .catch((err) => current && setState(err.message || 'The preview could not be shown.'));
    return () => { current = false; };
  }, [load]);

  return (
    <div className="print-page-layout docx-preview">
      {state !== 'ready' && (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-muted)', background: 'var(--white)' }}>
          {state === 'loading' ? 'Opening the Word file…' : state}
        </div>
      )}
      {isDraft && (
        <div style={{ padding: '6px 0', textAlign: 'center', fontSize: 13, fontWeight: 700, color: '#CC0000', background: 'var(--white)' }}>
          DRAFT - NOT SIGNED
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
};

export default DocxPreview;
