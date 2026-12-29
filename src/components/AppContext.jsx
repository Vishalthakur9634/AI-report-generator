import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, apiBlob } from '../services/api';
import { openUnsaved } from '../services/unsaved';
import CenteredCard from './CenteredCard';

const AppContext = createContext(null);

const SETTINGS_KEY = 'medra_settings_v2';
const EMPTY_QUEUE = { items: [], total: 0 };
const DEFAULT_SETTINGS = {
  highlightSummary: true,
  dictationLang: 'en-IN',
  activeCenterId: '',
  formatKey: 'usg-abdomen',
};

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Shown when an account does not belong to any center yet. */
const FirstCenter = ({ user, onCreate, onRetry, logout }) => {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    onCreate({ name }).catch((err) => setError(err.message));
  };
  return (
    <CenteredCard title="Add your center" text={`Create a diagnostic center, or ask a center's admin to add ${user.email}.`}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input className="input" aria-label="Center name" placeholder="Center name" required value={name} onChange={(e) => setName(e.target.value)} />
        {error && <div className="callout-error" role="alert">{error}</div>}
        <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center' }}>Create center</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>I have been added, check again</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
      </form>
    </CenteredCard>
  );
};

export function AppProvider({ user, updateUser, logout, children }) {
  const [health, setHealth] = useState({ status: 'checking', primary_model: 'openai/gpt-oss-120b', latencyMs: null });
  const [centers, setCenters] = useState(null); // null while loading
  const [centersError, setCentersError] = useState('');
  const [centerData, setCenterData] = useState({ id: null, reports: [], templates: [], formats: [], summary: null, queue: EMPTY_QUEUE });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const [pendingDraft, setPendingDraft] = useState(null);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const activeCenter = centers?.find((c) => c.id === settings.activeCenterId) || centers?.[0] || null;
  const centerId = activeCenter?.id;

  // Requests always name the center they are for, so data cannot mix when switching
  const centerApi = useCallback((path, options) => api(path, { ...options, center: centerId }), [centerId]);
  const unsaved = useMemo(() => openUnsaved(`${user.id}:${centerId}`), [user.id, centerId]);
  const centerBlob = useCallback((path, options) => apiBlob(path, { ...options, center: centerId }), [centerId]);

  const refreshCenters = useCallback(async () => {
    try {
      setCenters(await api('/centers'));
      setCentersError('');
    } catch (err) {
      setCentersError(err.message);
    }
  }, []);

  const saveCenter = useCallback(async ({ id, ...profile }) => {
    const saved = await api(id ? `/centers/${id}` : '/centers', { method: id ? 'PUT' : 'POST', body: profile });
    await refreshCenters();
    updateSettings({ activeCenterId: saved.id });
    return saved;
  }, [refreshCenters, updateSettings]);

  const deleteCenter = useCallback(async (id) => {
    await api(`/centers/${id}`, { method: 'DELETE' });
    await refreshCenters();
  }, [refreshCenters]);

  const refreshHealth = useCallback(async () => {
    const start = performance.now();
    try {
      const data = await api('/health');
      setHealth({ ...data, status: 'online', latencyMs: Math.round(performance.now() - start) });
    } catch {
      setHealth((prev) => ({ ...prev, status: 'offline', latencyMs: null }));
    }
  }, []);

  /** Loads one list and drops the answer if another center was opened meanwhile. */
  const refresh = useCallback(async (name, path = name) => {
    if (!centerId) return;
    const list = await centerApi(`/${path}`).catch(() => null);
    if (list) setCenterData((prev) => (prev.id === centerId ? { ...prev, [name]: list } : prev));
  }, [centerApi, centerId]);

  const refreshReports = useCallback(
    () => Promise.all([refresh('reports'), refresh('summary', 'reports/summary'), refresh('queue', 'reports/queue')]),
    [refresh]
  );
  const refreshTemplates = useCallback(() => refresh('templates'), [refresh]);
  const refreshFormats = useCallback(() => refresh('formats'), [refresh]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshCenters();
    refreshHealth();
    const timer = setInterval(refreshHealth, 30000);
    return () => clearInterval(timer);
  }, [refreshCenters, refreshHealth]);

  useEffect(() => {
    if (!centerId) return undefined;
    let current = true;
    const load = (path, fallback = []) => centerApi(`/${path}`).catch(() => fallback);
    Promise.all([load('reports'), load('templates'), load('formats'), load('reports/summary', null), load('reports/queue', EMPTY_QUEUE)])
      .then(([reports, templates, formats, summary, queue]) => {
        if (current) setCenterData({ id: centerId, reports, templates, formats, summary, queue });
      });
    return () => { current = false; };
  }, [centerApi, centerId]);

  // Reports move between typist and doctor, so look for changes made by others
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && refreshReports(), 30000);
    return () => clearInterval(timer);
  }, [refreshReports]);

  const isLoaded = centerData.id === centerId;
  const value = useMemo(() => ({
    user,
    updateUser,
    logout,
    health,
    reports: isLoaded ? centerData.reports : [],
    summary: isLoaded ? centerData.summary : null,
    queue: isLoaded ? centerData.queue : EMPTY_QUEUE,
    templates: isLoaded ? centerData.templates : [],
    formats: isLoaded ? centerData.formats : [],
    templatesLoading: !isLoaded,
    mobileMenuOpen,
    setMobileMenuOpen,
    settings,
    updateSettings,
    centers: centers || [],
    activeCenter,
    isAdmin: activeCenter?.role === 'admin',
    canSign: ['admin', 'doctor'].includes(activeCenter?.role),
    refreshCenters,
    saveCenter,
    deleteCenter,
    pendingDraft,
    setPendingDraft,
    centerApi,
    centerBlob,
    unsaved,
    refreshHealth,
    refreshTemplates,
    refreshReports,
    refreshFormats,
  }), [user, updateUser, logout, health, isLoaded, centerData, mobileMenuOpen, settings, updateSettings, centers, activeCenter,
    refreshCenters, saveCenter, deleteCenter, pendingDraft, centerApi, centerBlob, unsaved, refreshHealth, refreshTemplates, refreshReports, refreshFormats]);

  if (!centers) {
    return (
      <CenteredCard title={centersError ? 'Could not load' : 'Loading…'} text={centersError || 'Opening your workspace.'}>
        {centersError && <button type="button" className="btn btn-primary" onClick={refreshCenters}>Try again</button>}
      </CenteredCard>
    );
  }
  if (centers.length === 0) {
    return <FirstCenter user={user} onCreate={saveCenter} onRetry={refreshCenters} logout={logout} />;
  }
  return (
    <AppContext.Provider value={value}>
      {/* A new key clears every page, so one center's patient never stays on screen in another */}
      <React.Fragment key={centerId}>{children}</React.Fragment>
    </AppContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
