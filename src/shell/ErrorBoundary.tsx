import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

/**
 * Catches a page that fails to render so the rest of SWDR keeps working. An interrupted save may leave edits in memory only.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SWDR page error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <main className="crash" role="alert">
      <h1>This page hit a problem</h1>
      <p>Your last save may be incomplete. After reloading, check the latest text and any recovered drafts.</p>
      <p className="crash-detail">{this.state.error.message}</p>
      <div className="crash-actions">
        <button type="button" className="primary" onClick={() => window.location.reload()}>Reload</button>
        <button type="button" onClick={() => { window.location.hash = '#home'; window.location.reload(); }}>Go to projects</button>
      </div>
    </main>;
  }
}
