import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error && error.message
          ? error.message
          : 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('FactoryIQ UI error boundary caught:', error, errorInfo);
  }

  handleReload = (): void => {
    this.setState({hasError: false, errorMessage: ''});
    window.location.reload();
  };

  handleGoHome = (): void => {
    this.setState({hasError: false, errorMessage: ''});
    window.location.assign('/');
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6 text-ink-primary">
        <div className="w-full max-w-md bg-surface-card border border-hairline-soft rounded-lg shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-md bg-status-err-bg text-status-err flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-ink-primary">
                {this.props.fallbackTitle || 'Something went wrong'}
              </h1>
              <p className="text-sm text-ink-secondary leading-relaxed">
                FactoryIQ encountered an unexpected display error and prevented a blank screen.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="p-3 rounded-md bg-surface-low border border-hairline-soft text-xs font-mono text-ink-secondary break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Page</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="px-4 py-2 rounded-md border border-hairline bg-white hover:bg-surface-low text-sm font-medium text-ink-primary transition-colors"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
