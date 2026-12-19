import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error);
    return {
      hasError: true,
      errorMessage: rawMsg,
    };
  }

  override componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('AERIX AI ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      let parsedFriendly = 'Terminal encountered an unexpected state.';
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
        };
        if (parsed?.error) {
          parsedFriendly = `Sync error (${parsed.operationType || 'read'}): ${parsed.error}`;
        }
      } catch {
        if (this.state.errorMessage) {
          parsedFriendly = this.state.errorMessage;
        }
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-[#030b16] text-slate-100">
          <div className="max-w-md w-full liquid-glass rounded-3xl p-6 text-center border border-cyan-400/40 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center text-rose-300">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="font-display text-xl font-black tracking-wide text-cyan-100">
              AERIX AI RECOVERY
            </h1>
            <p className="font-mono text-xs text-slate-300 leading-relaxed break-words">
              {parsedFriendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="login-access-btn"
            >
              <RefreshCw className="w-4 h-4" />
              <span>RELOAD TERMINAL</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
