import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { API_URL } from '../services/api';

const AppContext = createContext(null);

const SETTINGS_KEY = 'medra_settings_v2';
const CENTERS_KEY = 'medra_centers_v2';

const DEFAULT_SETTINGS = {
  highlightSummary: true,
  dictationLang: 'en-US',
  reportStyle: 'balanced',
  saveHistory: true,
  activeCenterId: 'veridian-diagnostics',
};

// eslint-disable-next-line react-refresh/only-export-components
export const DEFAULT_CENTERS = [
  {
    id: 'veridian-diagnostics',
    name: 'VERIDIAN DIAGNOSTICS',
    shortCode: 'VD',
    tagline: 'RADIOLOGY | PATHOLOGY',
    slogan: 'Precision in Every Scan',
    phone1: '+91-98100 00142',
    phone2: '+91-98100 00143',
    email: 'reports@veridiandiagnostics.in',
    addressLine1: '24, Indiranagar 100 Feet Road',
    addressLine2: 'Bengaluru, Karnataka 560038',
    primaryColor: '#1B365D',
    accentColor: '#14594F',
    stripColor: '#1B365D',
    servicesLine:
      'Silent MRI (3T Platform) | CT scan (True 16 multidetectors-96 slice per rotation Recon.) | 3D/4D Ultrasound | Digital X-Ray (DR-500 mA) | Mammography | Advanced Pathology Lab | ECG/EEG/NCV/EMG/TMT/CT Denta Scan | DEXA Scan | Sleep Study',
    disclaimer:
      'N.B. This is only a professional opinion and not the final diagnosis. Please correlate clinical findings with scan findings, if any disparity arises, please ask for rescan, please intimate us for any typing mistakes and send the report for correction immediately within 7 days.',
    legalNotice: 'THIS REPORT IS NOT VALID FOR MEDICO LEGAL PURPOSES',
    pcpndtEnglish: 'Sex determination & sex selective abortion is prohibited & punishable offense.',
    pcpndtHindi: 'गर्भ का लिंग परीक्षण करना कानूनन अपराध है।',
    showPcpndt: true,
    doctors: [
      {
        name: 'DR. ARJUN MEHTA',
        signature: 'Arjun Mehta',
        font: '"Caveat", cursive',
        credentials:
          'M.D. (Radiodiagnosis)\nFellowship in Cross-Sectional Imaging\nSenior Consultant Radiologist',
      },
      {
        name: 'DR. KAVYA NAIR',
        signature: 'Kavya Nair',
        font: '"Dancing Script", cursive',
        credentials:
          'D.N.B. (Radiology)\nConsultant Radiologist\nAbdominal, Pelvic & Fetal Ultrasound Specialist',
      },
      {
        name: 'DR. ROHAN DESHMUKH',
        signature: 'Rohan Deshmukh',
        font: '"Caveat", cursive',
        credentials:
          'M.D. (Radiology), F.R.C.R.\nMedical Director & Head of Diagnostic Imaging\nCT/MRI & Whole Body Imaging',
      },
    ],
  },
];

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const LEGACY_PATTERN = /jsr|goverdhan|mathura|nikhil|nidhi|deepak|75794|jpdiagnostics|jp diagnostics/i;

function loadCenters() {
  try {
    localStorage.removeItem('medra_centers_v1');
    localStorage.removeItem('medra_settings_v1');
    const raw = localStorage.getItem(CENTERS_KEY);
    if (!raw) return DEFAULT_CENTERS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CENTERS;
    const cleaned = parsed.filter((c) => !LEGACY_PATTERN.test(JSON.stringify(c)));
    if (cleaned.length === 0) {
      localStorage.setItem(CENTERS_KEY, JSON.stringify(DEFAULT_CENTERS));
      return DEFAULT_CENTERS;
    }
    return cleaned;
  } catch {
    return DEFAULT_CENTERS;
  }
}

export function AppProvider({ children }) {
  const [health, setHealth] = useState({
    status: 'checking',
    mode: 'stateless',
    ai_provider: 'Groq',
    api_key_configured: false,
    primary_model: 'openai/gpt-oss-120b',
    models: [],
    latencyMs: null,
  });
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const [centers, setCenters] = useState(loadCenters);
  const [pendingDraft, setPendingDraft] = useState(null);

  const persistCenters = useCallback((next) => {
    setCenters(next);
    try {
      localStorage.setItem(CENTERS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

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

  const activeCenter =
    centers.find((c) => c.id === settings.activeCenterId) || centers[0] || DEFAULT_CENTERS[0];

  const saveCenter = useCallback(
    (centerObj) => {
      const exists = centers.some((c) => c.id === centerObj.id);
      const next = exists
        ? centers.map((c) => (c.id === centerObj.id ? centerObj : c))
        : [...centers, centerObj];
      persistCenters(next);
      updateSettings({ activeCenterId: centerObj.id });
    },
    [centers, persistCenters, updateSettings]
  );

  const deleteCenter = useCallback(
    (id) => {
      if (centers.length <= 1) return;
      const next = centers.filter((c) => c.id !== id);
      persistCenters(next);
      if (settings.activeCenterId === id) {
        updateSettings({ activeCenterId: next[0].id });
      }
    },
    [centers, persistCenters, settings.activeCenterId, updateSettings]
  );

  const refreshHealth = useCallback(async () => {
    const start = performance.now();
    try {
      const res = await fetch(`${API_URL}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHealth({
        ...data,
        status: 'online',
        latencyMs: Math.round(performance.now() - start),
      });
    } catch {
      setHealth((prev) => ({
        ...prev,
        status: 'offline',
        latencyMs: null,
      }));
    }
  }, []);

  const refreshTemplates = useCallback(async () => {
    setTemplatesLoading(true);
    try {
      const res = await fetch(`${API_URL}/templates/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTemplates(Array.isArray(data) ? data : []);
    } catch {
      setTemplates([]);
    } finally {
      setTemplatesLoading(false);
    }
  }, []);

  const refreshReports = useCallback(async () => {
    setReportsLoading(true);
    try {
      const res = await fetch(`${API_URL}/reports`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setReports(Array.isArray(data) ? data : []);
    } catch {
      setReports([]);
    } finally {
      setReportsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshHealth(), refreshTemplates(), refreshReports()]);
  }, [refreshHealth, refreshTemplates, refreshReports]);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshHealth, 30000);
    return () => clearInterval(timer);
  }, [refreshAll, refreshHealth]);

  return (
    <AppContext.Provider
      value={{
        health,
        templates,
        templatesLoading,
        reports,
        reportsLoading,
        mobileMenuOpen,
        setMobileMenuOpen,
        settings,
        updateSettings,
        centers,
        activeCenter,
        saveCenter,
        deleteCenter,
        pendingDraft,
        setPendingDraft,
        refreshHealth,
        refreshTemplates,
        refreshReports,
        refreshAll,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
