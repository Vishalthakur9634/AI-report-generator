import React, { createContext, useContext, useState, useCallback } from 'react';
import { Check, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, dismissToast }}>
      {children}
      <div className="toast-stack no-print" role="status" aria-live="polite">
        {toasts.map((toast) => {
          const isErr = toast.type === 'error';
          const isOk = toast.type === 'success';
          return (
            <div
              key={toast.id}
              className="toast-card"
              style={{
                borderColor: isErr ? 'var(--brick-border)' : isOk ? 'var(--brand-border)' : 'var(--line)',
                background: isErr ? 'var(--brick-soft)' : 'var(--white)',
              }}
            >
              <span style={{ marginTop: 2, flexShrink: 0, color: isErr ? 'var(--brick)' : isOk ? 'var(--brand)' : 'var(--ink-muted)' }}>
                {isOk ? <Check size={15} /> : isErr ? <AlertCircle size={15} /> : <Info size={15} />}
              </span>
              <span style={{ flex: 1, lineHeight: 1.45 }}>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss"
                style={{ background: 'none', border: 'none', color: 'var(--ink-muted)', cursor: 'pointer', display: 'flex', padding: 2 }}
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
