import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import CenteredCard from '../components/CenteredCard';
import DocxPreview from '../components/DocxPreview';
import { formatDate } from '../data/reportStatus';
import { PAGE_WIDTH, useFitZoom } from '../hooks/useFitZoom';
import { api, apiBlob } from '../services/api';

const TAGLINE = 'Your diagnostic report, signed by your doctor.';

const SharedPaper = ({ token, report }) => {
  const areaRef = useRef(null);
  const zoom = useFitZoom(areaRef, { padding: 24, min: 0.3 });
  const load = useCallback(() => apiBlob(`/public/reports/${token}/file`), [token]);

  return (
    <div className="shared-report">
      <header className="no-print">
        <div>
          <h1>{report.center_name}</h1>
          <p>{report.study}, signed by {report.signed_by} on {formatDate(report.signed_at)}{report.version > 1 && ' (corrected version)'}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={15} /> Print or save as PDF</button>
      </header>
      <main ref={areaRef} className="doc-scroll-area">
        <div className="print-zoom-wrapper" style={{ width: PAGE_WIDTH * zoom, margin: '0 auto' }}>
          <div style={{ width: PAGE_WIDTH, zoom }}>
            <DocxPreview load={load} />
          </div>
        </div>
      </main>
      <footer className="no-print">
        Show this report to your doctor. {report.center_phone && <>Questions? Call {report.center_name} at <a href={`tel:${report.center_phone.replace(/[^\d+]/g, '')}`}>{report.center_phone}</a>.</>}
      </footer>
    </div>
  );
};

/** What a patient sees after opening the link from WhatsApp. */
const SharedReport = () => {
  const { token } = useParams();
  const [state, setState] = useState({});

  useEffect(() => {
    let current = true;
    api(`/public/reports/${encodeURIComponent(token)}`)
      .then((report) => current && setState({ report }))
      .catch((err) => current && setState({ error: err.message }));
    return () => { current = false; };
  }, [token]);

  if (state.error) return <CenteredCard title="This link does not work" text={state.error} tagline={TAGLINE} />;
  if (!state.report) return <CenteredCard title="Loading…" text="Opening your report." tagline={TAGLINE} />;
  return <SharedPaper token={token} report={state.report} />;
};

export default SharedReport;
