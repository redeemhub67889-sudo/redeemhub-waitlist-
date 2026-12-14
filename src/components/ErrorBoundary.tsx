import React, { type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen nb-grid-bg flex items-center justify-center p-6">
          <div className="max-w-md w-full nb-card rounded-2xl p-6 sm:p-8">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#DC2626]">
              Application Recovery
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#111827]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#111827]/80 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg nb-btn-primary px-5 py-2.5 text-sm font-extrabold uppercase tracking-wide cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
