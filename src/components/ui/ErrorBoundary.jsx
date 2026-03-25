/**
 * Error Boundary Component
 * Catches any React errors thrown in child components.
 * Displays a fallback UI instead of crashing the entire app.
 */

import { Component } from 'react';
import PropTypes from 'prop-types';

const REPORT_URL = 'mailto:dev@example.com?subject=Dashboard+Error+Report';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    if (import.meta.env?.DEV) {
      console.error('[ErrorBoundary] Caught error:', error, errorInfo);
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo } = this.state;
      const isDev = import.meta.env?.DEV;

      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white rounded-2xl border border-red-200 shadow-lg overflow-hidden">
            {/* Header */}
            <div className="bg-red-50 border-b border-red-100 px-6 py-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-red-800">Đã xảy ra lỗi</h2>
                <p className="text-xs text-red-600">Dashboard không thể hiển thị nội dung này</p>
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4">
              {isDev && error ? (
                <div className="bg-slate-50 rounded-lg p-4 font-mono text-xs text-slate-700 overflow-auto max-h-48">
                  <div className="font-bold text-red-600 mb-1">{error.name}: {error.message}</div>
                  {errorInfo?.componentStack && (
                    <pre className="whitespace-pre-wrap text-slate-500 mt-2">
                      {errorInfo.componentStack.split('\n').slice(0, 8).join('\n')}
                    </pre>
                  )}
                </div>
              ) : (
                <div className="bg-slate-50 rounded-lg px-4 py-3">
                  <p className="text-sm text-slate-600">
                    Vui lòng thử tải lại trang hoặc quay về trang chủ. Nếu lỗi vẫn tiếp tục, hãy báo cáo với đội phát triển.
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={this.handleReload}
                  className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Tải lại trang
                </button>
                <button
                  onClick={this.handleGoHome}
                  className="px-4 py-2.5 border border-slate-300 hover:border-slate-400 text-slate-700 text-sm font-semibold rounded-lg transition-colors"
                >
                  Trang chủ
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

ErrorBoundary.propTypes = {
  children: PropTypes.node.isRequired,
};

export default ErrorBoundary;
