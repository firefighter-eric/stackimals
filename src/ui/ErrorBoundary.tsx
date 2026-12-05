import { Component, type ErrorInfo, type ReactNode } from 'react';
import { copyFor, readStoredLanguage } from './i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error details stay local; no telemetry is uploaded in this client-only build.
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = copyFor(readStoredLanguage());
    return (
      <main className="app-viewport">
        <div className="modal-backdrop" role="presentation">
          <section className="game-modal" role="alertdialog" aria-modal="true" aria-labelledby="crash-title">
            <p className="game-modal__eyebrow">{copy.loadFailed}</p>
            <h2 id="crash-title">{copy.animalsLost}</h2>
            <p>{copy.retryBody}</p>
            <button
              type="button"
              className="modal-button modal-button--primary"
              onClick={() => window.location.reload()}
            >
              {copy.retry}
            </button>
          </section>
        </div>
      </main>
    );
  }
}
