import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card p-4 my-3 border-danger text-center">
          <div className="d-flex justify-content-center mb-2">
            <div className="p-3 rounded-circle bg-danger bg-opacity-20 text-danger">
              <AlertTriangle size={32} />
            </div>
          </div>
          <h5 className="text-white fw-bold">
            {this.props.fallbackTitle || 'Something went wrong rendering this component'}
          </h5>
          <p className="text-dim fs-8 mb-3">
            {this.state.error?.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-2"
            onClick={this.handleRetry}
          >
            <RefreshCw size={14} /> Retry Component
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
