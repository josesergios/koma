import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Koma] Erro inesperado de renderização:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] p-6 text-slate-100">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#141417] p-6 text-center shadow-2xl">
          <h1 className="font-display text-lg font-bold text-white">Algo deu errado</h1>
          <p className="mt-2 text-sm text-slate-400">
            Ocorreu um erro inesperado ao exibir esta tela. Seus dados continuam salvos.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full rounded-xl bg-white py-2.5 text-sm font-bold text-black transition hover:bg-slate-200"
          >
            Recarregar app
          </button>
        </div>
      </div>
    );
  }
}
