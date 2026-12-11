import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isChunkLoadError } from '@/lib/lazyWithRetry';
import { confirmUpdateReload } from '@/lib/unsavedChanges';

interface Props {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const chunkError = isChunkLoadError(this.state.error);
      if (chunkError) {
        return (
          <div className="flex min-h-[50vh] items-center justify-center p-6">
            <div className="w-full max-w-md space-y-4 text-center">
              <RefreshCw className="mx-auto h-10 w-10 text-primary" />
              <h2 className="text-lg font-semibold">ApexOS was updated. Reload to continue.</h2>
              <Button onClick={() => { if (confirmUpdateReload()) window.location.reload(); }}>
                <RefreshCw className="h-4 w-4" />Reload
              </Button>
            </div>
          </div>
        );
      }
      return (
        <div className="min-h-[50vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">{this.props.fallbackTitle || 'Something went wrong'}</h2>
            <p className="text-sm text-muted-foreground">{this.state.error?.message || 'An unexpected error occurred while rendering this page.'}</p>
            <div className="flex gap-3 justify-center pt-2">
              <Button variant="outline" onClick={this.handleReset}><RefreshCw className="h-4 w-4 mr-2" />Try Again</Button>
              <Button variant="default" onClick={() => window.location.href = '/dashboard'}>Go to Dashboard</Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
