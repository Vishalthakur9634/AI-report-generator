import React from 'react';
import { formatTagLabel } from '../data/clinicalPresets';
import { DEFAULT_CENTERS } from '../data/defaultCenters';

const KNOWN_KEYS = new Set([
  'patient_id', 'patient_name', 'age', 'sex', 'ref_by', 'reg_date', 'report_date', 'date',
  'liver_finding', 'gallbladder_finding', 'pancreas_finding', 'spleen_finding',
  'kidneys_finding', 'urinary_bladder_finding', 'prostate_finding',
  'additional_finding', 'impression', 'findings', 'study',
]);

/**
 * Authentic A4 (210mm × 297mm -> 794px × 1123px at 96 DPI) clinical report renderer.
 * Dynamically adapts to whichever diagnostic center profile & template is active.
 * Never adds UI highlighters or citation markers onto the actual report document.
 */
const ReportDocumentPreview = ({
  data,
  center,
  templateName = 'USG Template',
  modality = 'USG',
}) => {
  const safeData = data || {};
  const c = center || DEFAULT_CENTERS[0];
  const primaryColor = c.primaryColor || '#3B1E54';
  const accentColor = c.accentColor || '#FF9800';
  const stripColor = c.stripColor || primaryColor;
  const doctors = Array.isArray(c.doctors) ? c.doctors.filter((d) => d?.name?.trim()) : [];

  const customExtraKeys = Object.keys(safeData).filter((k) => !KNOWN_KEYS.has(k));

  const studyTitle = (() => {
    if (safeData.study) return String(safeData.study).toUpperCase();
    const m = String(modality || 'USG').toUpperCase();
    if (m === 'USG') {
      const sex = String(safeData.sex || '').toLowerCase();
      if (sex.startsWith('f')) return 'USG WHOLE ABDOMEN FEMALE';
      return 'USG WHOLE ABDOMEN MALE';
    }
    if (templateName && !templateName.toLowerCase().includes('veridian diagnostics')) {
      return templateName.toUpperCase();
    }
    return `${m} DIAGNOSTIC REPORT`;
  })();

  const hasStructuredUsg = Boolean(
    safeData.liver_finding ||
      safeData.gallbladder_finding ||
      safeData.pancreas_finding ||
      safeData.spleen_finding ||
      safeData.kidneys_finding ||
      safeData.urinary_bladder_finding ||
      safeData.prostate_finding
  );

  const impressions = Array.isArray(safeData.impression)
    ? safeData.impression.filter((i) => String(i || '').trim())
    : typeof safeData.impression === 'string' && safeData.impression.trim()
    ? safeData.impression.split(/\r?\n+/).map((l) => l.trim()).filter(Boolean)
    : [];

  return (
    <div
      className="print-page-layout a4-sheet"
      style={{
        width: '794px',
        minHeight: '1123px',
        margin: '0 auto',
        padding: '38px 46px 32px',
        background: '#ffffff',
        color: '#000000',
        border: '1px solid #d5dcd9',
        boxShadow: '0 2px 10px rgba(28, 36, 34, 0.06)',
        fontFamily: '"Times New Roman", Times, Georgia, serif',
        fontSize: '11pt',
        lineHeight: 1.42,
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle Center Watermark */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 340,
          height: 340,
          opacity: 0.028,
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
          <circle cx="50" cy="50" r="44" fill="none" stroke={primaryColor} strokeWidth="6" />
          <text
            x="50"
            y="59"
            fontSize="24"
            fontWeight="bold"
            fill={primaryColor}
            textAnchor="middle"
            fontFamily="Times New Roman, serif"
          >
            {(c.shortCode || 'DC').slice(0, 3).toUpperCase()}
          </text>
        </svg>
      </div>

      {/* ==================== TOP + BODY ==================== */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        {/* 1. Center Letterhead Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            marginBottom: 8,
          }}
        >
          {/* Left emblem */}
          <div style={{ width: 76, flexShrink: 0 }}>
            <div
              style={{
                width: 68,
                height: 68,
                border: `3px double ${primaryColor}`,
                borderRadius: '50%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: primaryColor,
                fontWeight: 'bold',
                fontSize: 13,
                lineHeight: 1.05,
                textAlign: 'center',
                background: 'rgba(0,0,0,0.015)',
              }}
            >
              <div style={{ color: '#CC0000', fontSize: 8, marginBottom: 2 }}>★ ★</div>
              {(c.shortCode || 'DC').slice(0, 3).toUpperCase()}
              <div style={{ fontSize: 7.5, color: '#555555', marginTop: 1 }}>DIAG</div>
            </div>
          </div>

          {/* Center name & tagline */}
          <div style={{ flex: 1, textAlign: 'center', minWidth: 0 }}>
            <div
              style={{
                fontSize: c.name && c.name.length > 16 ? '18.5pt' : '22pt',
                fontWeight: 'bold',
                color: primaryColor,
                lineHeight: 1.08,
                letterSpacing: '0.5px',
                whiteSpace: 'nowrap',
              }}
            >
              {c.name}
            </div>
            {c.tagline && (
              <div
                style={{
                  fontSize: '10pt',
                  fontWeight: 'bold',
                  color: '#000000',
                  margin: '4px 0 4px',
                  letterSpacing: '1px',
                }}
              >
                {c.tagline}
              </div>
            )}
            {c.slogan && (
              <div
                style={{
                  display: 'inline-block',
                  fontSize: '8.4pt',
                  fontWeight: 'bold',
                  color: '#FFFFFF',
                  background: accentColor,
                  padding: '2px 14px',
                  borderRadius: 2,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                {c.slogan}
              </div>
            )}
          </div>

          {/* Right contact details */}
          <div
            style={{
              width: 196,
              flexShrink: 0,
              textAlign: 'right',
              fontSize: '8pt',
              color: '#333333',
              lineHeight: 1.48,
            }}
          >
            {c.phone1 && <div style={{ fontWeight: 'bold', color: primaryColor }}>{c.phone1}</div>}
            {c.phone2 && <div style={{ fontWeight: 'bold', color: primaryColor }}>{c.phone2}</div>}
            {c.email && <div>{c.email}</div>}
            {c.addressLine1 && <div>{c.addressLine1}</div>}
            {c.addressLine2 && <div>{c.addressLine2}</div>}
          </div>
        </div>

        <hr style={{ border: 'none', borderBottom: '1.5px solid #777777', margin: '6px 0 10px' }} />

        {/* 2. Patient Demographics Table */}
        <div style={{ borderBottom: '1px solid #888888', paddingBottom: 8, marginBottom: 8 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9.5pt', color: '#000000' }}>
            <tbody>
              <tr>
                <td style={{ fontWeight: 'bold', width: '13%', padding: '3px 0' }}>Patient ID</td>
                <td style={{ width: '39%' }}>: {safeData.patient_id || '—'}</td>
                <td style={{ fontWeight: 'bold', width: '14%' }}>Reg. Date</td>
                <td style={{ width: '34%' }}>: {safeData.reg_date || safeData.date || '—'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 'bold', padding: '3px 0' }}>Name</td>
                <td style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>
                  : {safeData.patient_name || '—'}
                </td>
                <td style={{ fontWeight: 'bold' }}>Report Date</td>
                <td>: {safeData.report_date || safeData.date || '—'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 'bold', padding: '3px 0' }}>Age</td>
                <td>
                  : {safeData.age || '—'}
                  <span style={{ fontWeight: 'bold', marginLeft: 26 }}>Sex :</span> {safeData.sex || '—'}
                </td>
                <td colSpan={2} style={{ verticalAlign: 'middle', paddingTop: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-end', height: 14, opacity: 0.78 }}>
                    {[1, 2, 1, 3, 1, 1, 2, 4, 1, 2, 3, 1, 2, 1, 4, 1, 2, 1, 3, 2, 1, 1, 2, 1, 3, 1, 2].map(
                      (w, idx) => (
                        <div key={idx} style={{ width: `${w}px`, height: '100%', background: '#000', marginRight: 1 }} />
                      )
                    )}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ fontWeight: 'bold', padding: '3px 0' }}>Ref. By</td>
                <td style={{ textTransform: 'uppercase' }} colSpan={3}>
                  : {safeData.ref_by || '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style={{ borderTop: '2px solid #000000', margin: '4px 0 18px' }} />

        {/* 3. Study Title */}
        <div
          style={{
            textAlign: 'center',
            fontWeight: 'bold',
            fontSize: '13pt',
            textDecoration: 'underline',
            marginBottom: 22,
            letterSpacing: '0.5px',
          }}
        >
          {studyTitle}
        </div>

        {/* 4. Findings Body — Exact real diagnostic report text (no highlighter!) */}
        <div
          style={{
            fontSize: '11pt',
            lineHeight: 1.6,
            color: '#000000',
            display: 'flex',
            flexDirection: 'column',
            gap: 11,
          }}
        >
          {safeData.findings ? (
            <div style={{ whiteSpace: 'pre-wrap', textAlign: 'justify' }}>{safeData.findings}</div>
          ) : hasStructuredUsg ? (
            <>
              {safeData.liver_finding && (
                <div style={{ textAlign: 'justify' }}>
                  The <strong><u>Liver</u></strong> {safeData.liver_finding}
                </div>
              )}
              {safeData.gallbladder_finding && (
                <div style={{ textAlign: 'justify' }}>
                  The <strong><u>Gall Bladder</u></strong> {safeData.gallbladder_finding}
                </div>
              )}
              {safeData.pancreas_finding && (
                <div style={{ textAlign: 'justify' }}>
                  The <strong><u>Pancreas</u></strong> {safeData.pancreas_finding}
                </div>
              )}
              {safeData.spleen_finding && (
                <div style={{ textAlign: 'justify' }}>
                  <strong><u>Spleen</u></strong> {safeData.spleen_finding}
                </div>
              )}
              {safeData.kidneys_finding && (
                <div style={{ textAlign: 'justify' }}>
                  Both <strong><u>Kidneys</u></strong> {safeData.kidneys_finding}
                </div>
              )}
              {safeData.urinary_bladder_finding && (
                <div style={{ textAlign: 'justify' }}>
                  The <strong><u>Urinary Bladder</u></strong> {safeData.urinary_bladder_finding}
                </div>
              )}
              {safeData.prostate_finding && (
                <div style={{ textAlign: 'justify' }}>
                  <strong>Prostate</strong>: {safeData.prostate_finding}
                </div>
              )}
              {safeData.additional_finding && (
                <div style={{ textAlign: 'justify', fontStyle: 'italic', marginTop: 4 }}>
                  {safeData.additional_finding}
                </div>
              )}
            </>
          ) : null}

          {/* Dynamic custom tags for non-USG / other diagnostic center templates */}
          {customExtraKeys.map((key) =>
            safeData[key] ? (
              <div key={key} style={{ textAlign: 'justify' }}>
                <strong><u>{formatTagLabel(key)}</u></strong>: {String(safeData[key])}
              </div>
            ) : null
          )}
        </div>

        {/* 5. Impression Section — Pure black bold clinical text */}
        {impressions.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <div
              style={{
                fontWeight: 'bold',
                textDecoration: 'underline',
                fontSize: '11.5pt',
                marginBottom: 8,
              }}
            >
              IMPRESSION:
            </div>
            <div style={{ paddingLeft: 14, fontSize: '11pt', lineHeight: 1.55 }}>
              <ol style={{ margin: 0, paddingLeft: 18, fontWeight: 'bold' }}>
                {impressions.map((imp, idx) => (
                  <li key={idx} style={{ marginBottom: 4 }}>
                    {imp}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* ==================== PINNED A4 BOTTOM: SIGNATURES + FOOTER ==================== */}
      <div style={{ position: 'relative', zIndex: 1, marginTop: 56 }}>
        {/* Signatory Doctors */}
        {doctors.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.min(doctors.length, 3)}, minmax(0, 1fr))`,
              gap: 20,
              fontSize: '7.4pt',
              color: '#222222',
              borderTop: '1px solid #d0d0d0',
              paddingTop: 12,
              lineHeight: 1.32,
            }}
          >
            {doctors.slice(0, 3).map((doc, idx) => (
              <div key={idx} style={{ position: 'relative' }}>
                {doc.signature && (
                  <div
                    style={{
                      position: 'absolute',
                      top: -34,
                      left: 6,
                      fontFamily: doc.font || '"Caveat", cursive',
                      fontSize: '21pt',
                      color: '#1B365D',
                      transform: `rotate(${idx === 1 ? -2 : -4}deg)`,
                      opacity: 0.88,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {doc.signature}
                  </div>
                )}
                <div style={{ height: 22 }} />
                <div style={{ fontWeight: 'bold', fontSize: '8.8pt', color: '#000000', marginBottom: 2 }}>
                  {doc.name}
                </div>
                <div style={{ whiteSpace: 'pre-line' }}>{doc.credentials}</div>
              </div>
            ))}
          </div>
        )}

        {/* Clinical Disclaimer */}
        {(c.disclaimer || c.legalNotice) && (
          <div
            style={{
              borderTop: '1px solid #777777',
              marginTop: 14,
              paddingTop: 5,
              textAlign: 'center',
              fontSize: '6.6pt',
              color: '#444444',
              lineHeight: 1.3,
            }}
          >
            {c.disclaimer && (
              <>
                {c.disclaimer}
                <br />
              </>
            )}
            {c.legalNotice && <strong style={{ color: '#000000' }}>{c.legalNotice}</strong>}
          </div>
        )}

        {/* Services Strip */}
        {c.servicesLine && (
          <div
            style={{
              background: stripColor,
              color: '#ffffff',
              textAlign: 'center',
              fontSize: '6.9pt',
              fontWeight: 'bold',
              padding: '5px 10px',
              margin: '6px 0 3px',
              lineHeight: 1.38,
              borderRadius: 2,
            }}
          >
            {c.servicesLine}
          </div>
        )}

        {/* PCPNDT Legal Footer */}
        {c.showPcpndt && (c.pcpndtEnglish || c.pcpndtHindi) && (
          <div
            style={{
              color: '#CC0000',
              textAlign: 'center',
              fontSize: '7.6pt',
              fontWeight: 'bold',
              marginTop: 3,
            }}
          >
            {c.pcpndtEnglish}
            {c.pcpndtEnglish && c.pcpndtHindi ? '  |  ' : ''}
            {c.pcpndtHindi}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportDocumentPreview;
