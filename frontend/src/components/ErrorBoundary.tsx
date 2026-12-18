import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let display = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(display);
      if (parsed && typeof parsed.error === 'string') {
        display = `${parsed.error}${parsed.path ? ` (${parsed.operationType} ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: display };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('BuildOS ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-soft-stone text-deep-navy flex items-center justify-center p-gutter-lg">
          <div className="max-w-lg w-full bg-white border border-light-outline-variant rounded-xs p-gutter-xl shadow-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm text-error">
              <span className="material-symbols-outlined text-[24px]">error_outline</span>
              <span className="font-mono text-mono-sm uppercase tracking-wider">
                Workspace Recovery
              </span>
            </div>
            <h1 className="font-headline text-headline-md text-deep-navy">
              Something interrupted the workspace
            </h1>
            <p className="font-body text-body-sm text-charcoal/85 break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                }}
                className="px-gutter-md py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer hover:bg-navy-20"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-gutter-md py-gutter-xs bg-soft-stone border border-light-outline-variant text-deep-navy rounded-xs font-label text-label-sm uppercase cursor-pointer hover:border-deep-navy"
              >
                Reload Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
