import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getLetterheadText, hasTextInside } from '../services/pdf/reportArea';

const MIN_SIZE = 60; // points
const EDGES = [
  { edge: 'top', label: 'Top edge of the box', keys: { ArrowUp: -2, ArrowDown: 2 } },
  { edge: 'bottom', label: 'Bottom edge of the box', keys: { ArrowUp: -2, ArrowDown: 2 } },
  { edge: 'left', label: 'Left edge of the box', keys: { ArrowLeft: -2, ArrowRight: 2 } },
  { edge: 'right', label: 'Right edge of the box', keys: { ArrowLeft: -2, ArrowRight: 2 } },
];

const getNote = (page, { hasReport, isEmpty }) => {
  if (hasReport) return null;
  if (isEmpty) return 'This page has no report on it. Aarogya keeps your letterhead and writes its standard lines in the box.';
  if (page.lines.length === 0) return 'This PDF is a scan or photo, so its text cannot be read. Put the whole old report inside the box. Aarogya keeps your letterhead and writes its standard lines in the box.';
  return 'Aarogya did not find any patient details in this PDF. Check that the box is in the right place.';
};

/** Lets a person mark which part of a PDF page is the report. The rest stays as the letterhead. */
const PdfAreaPicker = ({ pages, suggestion, busy, onBack, onContinue }) => {
  const [page] = pages;
  const [area, setArea] = useState(suggestion.area);
  const [wantsReport, setWantsReport] = useState(suggestion.hasReport);
  const [checked, setChecked] = useState(false);
  const paperRef = useRef(null);
  const pictureRef = useRef(null);

  useEffect(() => { pictureRef.current.replaceChildren(page.canvas); }, [page]);

  const { removed } = useMemo(() => getLetterheadText(page, area), [page, area]);
  const canUseReport = useMemo(() => hasTextInside(page, area), [page, area]);
  const useReport = wantsReport && canUseReport;

  const moveEdge = (edge, value) => {
    setChecked(false);
    setArea((prev) => {
      const limits = {
        top: [0, prev.bottom - MIN_SIZE], bottom: [prev.top + MIN_SIZE, page.height],
        left: [0, prev.right - MIN_SIZE], right: [prev.left + MIN_SIZE, page.width],
      }[edge];
      return { ...prev, [edge]: Math.min(Math.max(value, limits[0]), limits[1]) };
    });
  };
  const onDrag = (edge) => (e) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const paper = paperRef.current.getBoundingClientRect();
    moveEdge(edge, ['top', 'bottom'].includes(edge)
      ? ((e.clientY - paper.top) / paper.height) * page.height
      : ((e.clientX - paper.left) / paper.width) * page.width);
  };
  const place = ({ x0, x1, y0, y1 }) => ({
    left: `${(x0 / page.width) * 100}%`, width: `${((x1 - x0) / page.width) * 100}%`,
    top: `${(y0 / page.height) * 100}%`, height: `${((y1 - y0) / page.height) * 100}%`,
  });
  const note = getNote(page, suggestion);

  return (
    <div className="pdf-area">
      <div className="pdf-area-paper" ref={paperRef} style={{ aspectRatio: `${page.width} / ${page.height}` }}>
        <div ref={pictureRef} />
        {removed.map((text) => <span key={`${text.x0}-${text.y0}`} className="pdf-area-removed" style={{ ...place(text), background: text.background }} />)}
        <div className="pdf-area-box" style={place({ x0: area.left, x1: area.right, y0: area.top, y1: area.bottom })}>
          <b>New for every patient</b>
          {EDGES.map(({ edge, label, keys }) => (
            <span
              key={edge}
              className={`pdf-area-edge ${edge}`}
              role="slider"
              tabIndex={0}
              aria-label={label}
              aria-orientation={['top', 'bottom'].includes(edge) ? 'vertical' : 'horizontal'}
              aria-valuemin={0}
              aria-valuemax={Math.round(['top', 'bottom'].includes(edge) ? page.height : page.width)}
              aria-valuenow={Math.round(area[edge])}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={onDrag(edge)}
              onKeyDown={(e) => {
                if (!keys[e.key]) return;
                e.preventDefault();
                moveEdge(edge, area[edge] + keys[e.key]);
              }}
            />
          ))}
        </div>
      </div>

      <div className="pdf-area-side">
        <p>
          Everything <strong>outside the box</strong> is your letterhead. It is printed the same on every report.
          Everything <strong>inside</strong> is written new for each patient. Drag the edges if the box is not right.
        </p>
        {note && <div className="callout-info">{note}</div>}
        <fieldset>
          <legend>Inside the box, new reports look like</legend>
          <label className="check">
            <input type="radio" name="pdf-lines" checked={useReport} disabled={!canUseReport} onChange={() => setWantsReport(true)} />
            <span>This PDF<small>{canUseReport ? 'The same tables, fonts and order. You check each line next.' : 'Not possible, because there is no text to read in the box.'}</small></span>
          </label>
          <label className="check">
            <input type="radio" name="pdf-lines" checked={!useReport} onChange={() => setWantsReport(false)} />
            <span>Aarogya’s standard report<small>Patient details, findings and impression on your letterhead.</small></span>
          </label>
        </fieldset>
        {removed.length > 0 && (
          <p className="pdf-area-note">Removed from the letterhead: {removed.map((r) => `“${r.text}”`).join(', ')}</p>
        )}
        <label className="check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>No patient’s name, barcode, scan picture or signature is outside the box.</span>
        </label>
        <footer>
          <button type="button" className="btn btn-secondary" onClick={onBack}>Back</button>
          <button type="button" className="btn btn-primary" disabled={!checked || busy} onClick={() => onContinue(area, { useReport })}>
            {busy && <Loader2 size={14} className="spin-slow" />} {useReport ? 'Continue' : 'Create template'}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default PdfAreaPicker;
