import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useApp } from '../components/AppContext';
import PageHeader from '../components/PageHeader';
import { CORRECTION_REASONS } from '../data/reportStatus';
import { saveBlob } from '../services/api';

const formatMinutes = (minutes) => {
  if (minutes === null) return '–';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${Math.round(minutes / 60 / 24)} days`;
};

/** One hue and a number on every row, so the bars can also be read as a table. */
const BarList = ({ rows, empty }) => {
  if (rows.length === 0) return <p className="list-note">{empty}</p>;
  const most = Math.max(...rows.map((row) => row.count));
  return (
    <ul className="bar-list">
      {rows.map(({ name, count }) => (
        <li key={name}>
          <span>{name}</span><strong>{count}</strong>
          <i style={{ width: `${(count / most) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
};

const COLUMNS = [
  ['serial', 'No.'], ['date', 'Date of scan'], ['patient_name', 'Name'], ['patient_id', 'Patient ID'], ['age', 'Age'],
  ['guardian_name', 'Husband / father / mother'], ['address', 'Address'], ['phone', 'Mobile'], ['sons', 'Living sons'], ['daughters', 'Living daughters'],
  ['lmp_or_weeks', 'LMP / weeks'], ['referred_by', 'Referred by'], ['indications', 'Indications'], ['declaration_date', 'Declaration signed on'],
  ['conveyed_to', 'Result given to'], ['conveyed_on', 'Result given on'], ['doctor', 'Doctor'], ['registration_no', 'Reg. No.'], ['status', 'Status'],
];

function toCsv(rows) {
  const cell = (value) => {
    const text = String(value ?? '').replace(/\s*\n\s*/g, ', ');
    return `"${(/^[=+\-@\t]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`; // a spreadsheet must not run text as a formula
  };
  return `\uFEFF${[COLUMNS.map(([, label]) => label), ...rows.map((row) => COLUMNS.map(([key]) => row[key]))].map((line) => line.map(cell).join(',')).join('\r\n')}`;
}

const PregnancyRegister = () => {
  const { centerApi } = useApp();
  const [month, setMonth] = useState(() => new Date().toLocaleDateString('en-CA').slice(0, 7));
  const [state, setState] = useState({ data: null, error: '' });

  useEffect(() => {
    if (!month) return undefined;
    let current = true;
    centerApi(`/insights/form-f?month=${month}`)
      .then((data) => current && setState({ data, error: '' }))
      .catch((err) => current && setState({ data: null, error: err.message }));
    return () => { current = false; };
  }, [centerApi, month]);

  const { data, error } = state;
  const [year, number] = month.split('-').map(Number);
  const due = month && new Date(year, number, 5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <section>
      <div className="section-head">
        <h2>Ultrasound of pregnant women</h2>
        <input className="input" type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <p className="section-text">The PCPNDT rules ask for a report of the whole month by the 5th of the next one{due && `: here, ${due}`}. Send it to your Appropriate Authority in the form they ask for.</p>
      {error && <div className="callout-error" role="alert">{error}</div>}
      {data?.rows.length === 0 && <p className="list-note">No scan of a pregnant woman is recorded in this month.</p>}
      {data?.rows.length > 0 && (
        <>
          {data.unsigned > 0 && <p className="callout-warn">{data.unsigned} of these {data.rows.length} reports {data.unsigned === 1 ? 'is' : 'are'} not signed yet.</p>}
          <div className="table-scroll">
            <table className="plain-table">
              <thead><tr><th>No.</th><th>Date</th><th>Patient</th><th>Weeks</th><th>Referred by</th><th>Doctor</th></tr></thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row._id}>
                    <td>{row.serial}</td><td>{row.date.split('-').reverse().join('/')}</td>
                    <td><Link to={`/studio?id=${row._id}`}>{row.patient_name}</Link></td>
                    <td>{row.lmp_or_weeks || '–'}</td><td>{row.referred_by || '–'}</td><td>{row.doctor || 'Not signed'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => saveBlob(new Blob([toCsv(data.rows)], { type: 'text/csv' }), `Form_F_register_${month}.csv`)}>
            <Download size={15} /> Download for Excel
          </button>
        </>
      )}
    </section>
  );
};

const Insights = () => {
  const { centerApi } = useApp();
  const [days, setDays] = useState(30);
  const [state, setState] = useState({ data: null, error: '' });

  useEffect(() => {
    let current = true;
    centerApi(`/insights?days=${days}`)
      .then((data) => current && setState({ data, error: '' }))
      .catch((err) => current && setState({ data: null, error: err.message }));
    return () => { current = false; };
  }, [centerApi, days]);

  const { data, error } = state;
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Insights"
        text="Where reports wait, why signed ones were corrected, and who sends you patients."
        action={(
          <div className="segmented" role="group" aria-label="Period">
            {[7, 30, 90].map((n) => <button key={n} type="button" aria-pressed={n === days} onClick={() => setDays(n)}>{n} days</button>)}
          </div>
        )}
      />
      <div className="page-body insights">
        {error && <div className="callout-error" role="alert">{error}</div>}
        {!data && !error && <p className="list-note">Loading…</p>}
        {data && (
          <>
            <section>
              <div className="section-head">
                <h2>How long a report takes</h2>
                {data.late > 0 && <Link to="/reports?tab=late">{data.late} late now</Link>}
              </div>
              <dl className="stats">
                <div><dt>From start to signature</dt><dd>{formatMinutes(data.minutes.total)}</dd></div>
                <div><dt>Waiting for dictation</dt><dd>{formatMinutes(data.minutes.until_dictated)}</dd></div>
                <div><dt>Dictation to signature</dt><dd>{formatMinutes(data.minutes.until_signed)}</dd></div>
                <div><dt>Signed on time</dt><dd>{data.on_time.of ? `${data.on_time.count} of ${data.on_time.of}` : '–'}</dd></div>
                <div><dt>Urgent, doctor informed</dt><dd>{data.urgent.count ? `${data.urgent.informed} of ${data.urgent.count}` : '–'}</dd></div>
                <div><dt>Time to inform</dt><dd>{formatMinutes(data.urgent.minutes)}</dd></div>
              </dl>
              <p className="section-text">Times are medians: half of the reports were faster. {data.signed} of {data.total} reports from this period are signed.</p>
            </section>
            <div className="insight-columns">
              <section>
                <div className="section-head"><h2>Why signed reports were corrected</h2></div>
                {data.corrections.reports > 0 && <p className="section-text">{data.corrections.reports} of {data.signed} signed reports.</p>}
                <BarList rows={data.corrections.reasons.map((r) => ({ name: CORRECTION_REASONS[r.reason], count: r.count }))} empty="No signed report was corrected." />
              </section>
              <section>
                <div className="section-head"><h2>Who sends patients</h2></div>
                <BarList rows={data.referrers} empty="No referring doctor is recorded yet." />
              </section>
              <section>
                <div className="section-head"><h2>Studies</h2></div>
                <BarList rows={data.studies} empty="No reports in this period." />
              </section>
            </div>
          </>
        )}
        <PregnancyRegister />
      </div>
    </div>
  );
};

export default Insights;
