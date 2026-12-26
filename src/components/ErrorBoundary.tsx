import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
  resetLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary caught]', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0e14] p-6 text-[#dfe2eb]">
          <div className="max-w-md w-full rounded-sm border border-[#44474e] bg-[#181c22] p-6 text-center flex flex-col gap-4">
            <h2 className="font-headline text-2xl font-semibold text-[#eec068]">
              {this.props.fallbackTitle ?? 'Something went wrong'}
            </h2>
            <p className="text-sm text-[#c4c6cf] leading-relaxed">
              This view ran into a rendering error and was safely stopped. You can retry or return to the menu.
            </p>
            {this.state.message && (
              <p className="text-[11px] font-mono text-[#8e9099] break-words bg-[#0a0e14] border border-[#44474e]/50 rounded-sm px-3 py-2">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="mx-auto px-5 py-2 rounded-sm bg-[#eec068] text-[#412d00] text-xs font-bold tracking-wider uppercase hover:bg-[#f9ca71] transition-colors"
            >
              {this.props.resetLabel ?? 'Return to Menu'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
