import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Trash2 } from 'lucide-react';
import { MEDICAL_REGISTER_URL } from '../data/reportStatus';
import { api } from '../services/api';
import { useApp } from './AppContext';
import { useToast } from './ToastContext';

/** People who can use the active center. */
const CenterMembers = () => {
  const { activeCenter, isAdmin, user, refreshCenters } = useApp();
  const { addToast } = useToast();
  const [members, setMembers] = useState([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('typist');
  const path = `/centers/${activeCenter.id}/members`;

  const load = useCallback(() => api(path).then(setMembers).catch((err) => addToast(err.message, 'error')), [path, addToast]);
  useEffect(() => { load(); }, [load]);

  const run = async (action) => {
    try {
      const { message } = await action();
      addToast(message, 'success');
      await load();
      return true;
    } catch (err) {
      addToast(err.message, 'error');
      return false;
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (await run(() => api(path, { method: 'POST', body: { email, role } }))) setEmail('');
  };

  return (
    <section style={{ marginBottom: 34 }}>
      <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>People at {activeCenter.name}</h2>
      <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginBottom: 10 }}>
        Typists prepare reports. Doctors also sign them and approve wording. Admins also manage the center.
        {isAdmin && <> Before a doctor can sign, look up their registration number in the <a className="text-btn" href={MEDICAL_REGISTER_URL} target="_blank" rel="noreferrer">Indian Medical Register</a> or your state council's register. Aarogya cannot do this for you.</>}
      </p>
      <div style={{ borderTop: '1px solid var(--line)' }}>
        {members.map((m) => (
          <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{m.name}{m.id === user.id && ' (you)'}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{m.email}</div>
              {m.role !== 'typist' && (
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  {m.registration_no ? `${m.qualification}, Reg. No. ${m.registration_no}` : 'No registration number yet, so this person cannot sign.'}
                </div>
              )}
            </div>
            {m.registration_no && m.role !== 'typist' && (m.registration_checked
              ? <span className="status-badge done"><BadgeCheck size={13} /> Number checked</span>
              : isAdmin && (
                <button
                  type="button" className="btn btn-secondary btn-sm"
                  onClick={() => run(async () => {
                    const answer = await api(`${path}/${m.id}/check`, { method: 'POST', body: { registration_no: m.registration_no } });
                    if (m.id === user.id) await refreshCenters();
                    return answer;
                  })}
                >
                  I found it in the register
                </button>
              ))}
            <span className="status-badge neutral">{m.role}</span>
            {isAdmin && m.id !== user.id && (
              <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: 'var(--brick)' }} aria-label={`Remove ${m.name}`} onClick={() => run(() => api(`${path}/${m.id}`, { method: 'DELETE' }))}>
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}
      </div>
      {isAdmin && (
        <form onSubmit={add} style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <input className="input" type="email" required aria-label="Email" placeholder="Email of an existing account" style={{ flex: 1, minWidth: 200 }} value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="input" aria-label="Role" style={{ width: 120 }} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="typist">Typist</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" className="btn btn-secondary">Add person</button>
        </form>
      )}
    </section>
  );
};

export default CenterMembers;
