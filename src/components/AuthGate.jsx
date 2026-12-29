import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { LOGOUT_EVENT, api, getToken, setToken } from '../services/api';
import { clearUnsaved, hasUnsaved } from '../services/unsaved';
import { AppProvider } from './AppContext';
import CenteredCard from './CenteredCard';

const Field = ({ label, ...props }) => (
  <label style={{ display: 'block', fontSize: 13, fontWeight: 500 }}>
    {label}
    <input className="input" style={{ marginTop: 6 }} {...props} />
  </label>
);

const LoginForm = ({ onLogin, notice }) => {
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', center_name: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token, user } = await api(isNew ? '/auth/register' : '/auth/login', { method: 'POST', body: form });
      setToken(token);
      onLogin(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <CenteredCard
      title={isNew ? 'Create your account' : 'Log in'}
      text={isNew ? 'Leave the center name empty if a center will add you.' : 'Reports contain patient data, so an account is needed.'}
    >
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {isNew && <Field label="Your name" required autoComplete="name" {...bind('name')} />}
        <Field label="Email" type="email" required autoComplete="email" {...bind('email')} />
        <Field label="Password" type="password" required minLength={isNew ? 8 : undefined} autoComplete={isNew ? 'new-password' : 'current-password'} {...bind('password')} />
        {isNew && <Field label="Diagnostic center name" placeholder="e.g. City Scan Centre" {...bind('center_name')} />}
        {(error || notice) && <div className="callout-error" role="alert" style={{ fontSize: 13.5 }}>{error || notice}</div>}
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ justifyContent: 'center' }}>
          {busy && <Loader2 size={14} className="spin-slow" />} {isNew ? 'Create account' : 'Log in'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setIsNew(!isNew); setError(''); }}>
          {isNew ? 'I already have an account' : 'Create an account'}
        </button>
      </form>
    </CenteredCard>
  );
};

/** Shows the app only to a logged-in user. */
const AuthGate = ({ children }) => {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(getToken()));
  const [notice, setNotice] = useState('');

  const logout = useCallback(() => {
    if (hasUnsaved() && !window.confirm('Some notes or changes are not saved yet. Log out and lose them?')) return;
    clearUnsaved(); // no patient data stays in the browser
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setUser(null);
      setNotice(hasUnsaved() ? 'Please log in again. Your unsaved work is kept.' : 'Please log in again.');
    };
    window.addEventListener(LOGOUT_EVENT, onExpired);
    if (getToken()) {
      api('/auth/me')
        .then(setUser)
        .catch((err) => setNotice(err.message))
        .finally(() => setChecking(false));
    }
    return () => window.removeEventListener(LOGOUT_EVENT, onExpired);
  }, []);

  if (checking) return <CenteredCard title="Loading…" text="Checking your login." />;
  if (!user) return <LoginForm notice={notice} onLogin={(next) => { setNotice(''); clearUnsaved(next.id); setUser(next); }} />;
  return <AppProvider key={user.id} user={user} updateUser={setUser} logout={logout}>{children}</AppProvider>;
};

export default AuthGate;
