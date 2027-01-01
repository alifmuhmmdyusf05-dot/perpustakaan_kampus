import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
          <div className="max-w-md rounded-[var(--radius-card)] border border-line bg-panel p-8 text-center">
            <h1 className="text-xl font-semibold text-ink">Terjadi kesalahan tampilan</h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Muat ulang halaman. Bila masalah berlanjut, hubungi pengelola perpustakaan.
            </p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Muat ulang
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
