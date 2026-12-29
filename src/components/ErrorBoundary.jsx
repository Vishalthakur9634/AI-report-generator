import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected UI error.' };
  }

  componentDidCatch(error, info) {
    console.error('Aarogya ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: 'var(--white)',
          }}
        >
          <div style={{ maxWidth: 420, width: '100%', padding: 28, border: '1px solid var(--line)', borderRadius: 12, textAlign: 'center' }}>
            <AlertCircle size={28} color="var(--brick)" style={{ margin: '0 auto 12px' }} />
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Something went wrong</h2>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', marginBottom: 18 }}>{this.state.errorMessage}</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <RotateCcw size={14} /> Reload Aarogya
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
