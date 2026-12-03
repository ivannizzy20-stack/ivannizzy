import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Erro de operação (${parsed.operationType || 'dados'}): ${parsed.error}`;
      }
    } catch {
      // Keep plain message
    }
    return {
      hasError: true,
      errorMessage: readable,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary capturou erro:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-zinc-950 flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-zinc-200 p-8 bg-zinc-50">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-6 h-6 text-zinc-950 shrink-0" />
              <h1 className="text-xl font-semibold tracking-tight">
                Ocorreu uma falha inesperada
              </h1>
            </div>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6">
              {this.state.errorMessage ||
                'Não foi possível concluir a operação solicitada. Tente recarregar a página.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recarregar plataforma</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
