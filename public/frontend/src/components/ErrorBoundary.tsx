import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State { return { hasError: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-6">
        <div className="text-center max-w-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <RefreshCw size={20} className="text-red-400" />
          </div>
          <h2 className="text-[17px] font-bold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-[13px] text-gray-500 mb-5 leading-relaxed">
            An unexpected error occurred. Try refreshing the page.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-xl transition-colors"
          >
            Refresh page
          </button>
        </div>
      </div>
    );
  }
}
