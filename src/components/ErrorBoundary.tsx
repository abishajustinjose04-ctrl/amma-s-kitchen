import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected issue interrupted this view.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Amma's Kitchen ErrorBoundary caught:", error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full rounded-2xl border border-[#C47752]/50 bg-[#FFFDF8] dark:bg-[#1A231E] p-8 text-center space-y-4 shadow-sm">
            <AlertTriangle className="w-10 h-10 mx-auto text-[#C47752]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              Something went wrong in the kitchen
            </h2>
            <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">
              {this.state.errorMessage} Your saved recipes and cookbook are safe.
            </p>
            <button
              type="button"
              onClick={this.handleRecover}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Return to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
