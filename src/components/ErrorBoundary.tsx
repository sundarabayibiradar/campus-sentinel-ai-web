import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F3F8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#F7F3EA] border border-[#991B1B]/30 p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#101735]">
              Something interrupted the workspace
            </h1>
            <p className="text-xs text-[#101735]/75 font-mono break-words bg-white p-3 rounded-lg border border-[#101735]/10">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 rounded-lg bg-[#51258F] text-[#F7F3EA] text-xs font-semibold"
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
