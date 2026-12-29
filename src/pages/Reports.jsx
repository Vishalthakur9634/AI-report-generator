import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useApp } from '../components/AppContext';
import PageHeader from '../components/PageHeader';
import { formatDate, formatDue, getPatientName, getStage } from '../data/reportStatus';

const PAGE_SIZE = 50;
const TABS = [
  { key: 'all', label: 'All', query: '', empty: 'No reports yet. Start one with New report.' },
  { key: 'urgent', label: 'Urgent', query: 'urgent=1', empty: 'No urgent reports are waiting for a call.' },
  { key: 'late', label: 'Late', query: 'late=1', empty: 'No report is late.' },
  { key: 'registered', label: 'To report', query: 'status=registered', empty: 'No registered patient is waiting for a report.' },
  { key: 'draft', label: 'Drafts', query: 'status=draft', empty: 'No drafts.' },
  { key: 'review', label: 'Waiting for doctor', query: 'status=review', empty: 'Nothing is waiting for a doctor.' },
  { key: 'final', label: 'Signed, to give', query: 'status=final', empty: 'Every signed report was given to its patient.' },
  { key: 'delivered', label: 'Given to patient', query: 'status=delivered', empty: 'No report was given to a patient yet.' },
];

const PERIODS = { 1: 'Today', 7: 'Last 7 days', 30: 'Last 30 days' };

function getStart(days) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - (days - 1));
  return date.toISOString();
}

const Reports = () => {
  const { centerApi, summary } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0];
  const days = PERIODS[params.get('days')] ? params.get('days') : '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ reports: null, hasMore: false, error: '' });
  const counts = JSON.stringify(summary); // when a colleague moves a report on, the list loads again

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      const query = [
        tab.query,
        days && `from=${encodeURIComponent(getStart(Number(days)))}`,
        search.trim() && `q=${encodeURIComponent(search.trim())}`,
      ].filter(Boolean).join('&');
      const pages = Array.from({ length: page }, (_, i) => centerApi(`/reports?page=${i + 1}&${query}`));
      Promise.all(pages)
        .then((lists) => current && setState({ reports: lists.flat(), hasMore: lists.at(-1).length === PAGE_SIZE, error: '' }))
        .catch((err) => current && setState((prev) => ({ ...prev, error: err.message })));
    }, search ? 250 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [centerApi, tab, days, search, page, counts]);

  const show = (nextTab, nextDays) => {
    setPage(1);
    setState({ reports: null, hasMore: false, error: '' });
    setParams({ ...(nextTab !== 'all' && { tab: nextTab }), ...(nextDays && { days: nextDays }) }, { replace: true });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Reports"
        text="Every report of this center, from the front desk to the patient."
        action={<Link to="/studio" className="btn btn-primary"><Plus size={15} /> New report</Link>}
      />
      <div className="page-body">
        <div className="list-tools">
          <label className="search-box">
            <Search size={16} aria-hidden="true" />
            <input
              className="input" type="search" aria-label="Search by name, ID or mobile" placeholder="Search by name, ID or mobile"
              value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </label>
          <select className="input" aria-label="Created" value={days} onChange={(e) => show(tab.key, e.target.value)}>
            <option value="">Any time</option>
            {Object.entries(PERIODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <div className="underline-tabs" role="tablist" aria-label="Report stage">
          {TABS.map(({ key, label }) => (
            <button key={key} type="button" role="tab" aria-selected={key === tab.key} className={`underline-tab ${key === tab.key ? 'active' : ''}`} onClick={() => show(key, days)}>
              {label}{summary?.[key] > 0 && <span className={`tab-count ${key === 'urgent' ? 'urgent' : ''}`}>{summary[key]}</span>}
            </button>
          ))}
        </div>

        {state.error && <div className="callout-error" role="alert" style={{ marginTop: 18 }}>{state.error}</div>}
        {!state.error && !state.reports && <p className="list-note">Loading…</p>}
        {state.reports?.length === 0 && <p className="list-note">{search.trim() ? `No report matches "${search.trim()}".` : days ? 'No report from this period is here.' : tab.empty}</p>}
        {state.reports?.length > 0 && (
          <table className="report-table">
            <thead><tr><th>Patient</th><th>Study</th><th>Stage</th><th>Created</th></tr></thead>
            <tbody>
              {state.reports.map((report) => {
                const stage = getStage(report.status);
                const details = [report.patient_id, report.age, report.sex].filter((v) => v && v !== 'N/A').join(', ');
                return (
                  <tr key={report._id}>
                    <td>
                      <Link to={`/studio?id=${report._id}`}>{getPatientName(report)}</Link>
                      {details && <small>{details}</small>}
                    </td>
                    <td>{report.format_name}</td>
                    <td>
                      <span className={`status-badge ${stage.badge}`}>{stage.label}</span>
                      {report.priority && !report.signed_at && <span className="status-badge error">Emergency</span>}
                      {report.corrections > 0 && <span className="status-badge neutral">Corrected</span>}
                      {report.urgent && <span className={`status-badge ${report.informed_at ? 'neutral' : 'error'}`}>{report.informed_at ? 'Urgent, informed' : 'Urgent'}</span>}
                      {report.return_note && <small>Doctor asked: {report.return_note}</small>}
                      {!report.signed_at && report.due_at && <small title={formatDate(report.due_at)}>{formatDue(report.due_at)}</small>}
                      {report.signed_by && <small>Signed by {report.signed_by}</small>}
                    </td>
                    <td>{formatDate(report.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {state.hasMore && <button type="button" className="btn btn-secondary" style={{ marginTop: 18 }} onClick={() => setPage(page + 1)}>Show more</button>}
      </div>
    </div>
  );
};

export default Reports;
