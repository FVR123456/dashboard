import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw, Home, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode | ((props: { error: Error; resetErrorBoundary: () => void }) => ReactNode)
  onReset?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  showDetails: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      showDetails: false,
    }
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    try {
      console.error('[ErrorBoundary] React rendering error caught:', error)
      if (errorInfo?.componentStack) {
        console.error('[ErrorBoundary] Component stack:', errorInfo.componentStack)
      }
    } catch {
      // Safe fallback if logging environment fails
    }
  }

  handleReload = (): void => {
    try {
      window.location.reload()
    } catch {
      window.location.href = window.location.href
    }
  }

  handleGoHome = (): void => {
    try {
      this.handleReset()
      window.location.href = '/'
    } catch {
      window.location.href = '/'
    }
  }

  handleReset = (): void => {
    this.props.onReset?.()
    this.setState({
      hasError: false,
      error: null,
      showDetails: false,
    })
  }

  toggleDetails = (): void => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }))
  }

  render(): ReactNode {
    const { hasError, error, showDetails } = this.state
    const { children, fallback } = this.props

    if (hasError && error) {
      if (typeof fallback === 'function') {
        return fallback({ error, resetErrorBoundary: this.handleReset })
      }
      if (fallback) {
        return fallback
      }

      return (
        <div className="min-h-[80vh] flex items-center justify-center p-6 bg-background">
          <div className="max-w-lg w-full p-6 sm:p-8 rounded-2xl border border-border bg-card shadow-2xl text-center">
            <div className="w-16 h-16 rounded-full bg-rose-500/10 text-rose-500 inline-flex items-center justify-center mb-5">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold tracking-tight mb-2 text-foreground">
              ¡Ups! Algo no salió como esperábamos
            </h2>

            <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
              La aplicación ha detectado un problema inesperado en esta vista. Puedes intentar
              recargar la página o regresar al inicio para continuar trabajando.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-4">
              <Button onClick={this.handleReload} className="gap-2 w-full sm:w-auto">
                <RotateCcw className="w-4 h-4" />
                Recargar
              </Button>
              <Button variant="outline" onClick={this.handleGoHome} className="gap-2 w-full sm:w-auto">
                <Home className="w-4 h-4" />
                Volver al inicio
              </Button>
            </div>

            {error?.message && (
              <div className="mt-4 text-left border-t border-border pt-4">
                <button
                  type="button"
                  onClick={this.toggleDetails}
                  className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span>{showDetails ? 'Ocultar detalles técnicos' : 'Ver detalles técnicos'}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showDetails ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showDetails && (
                  <pre className="mt-3 p-3 rounded-lg bg-muted text-rose-500 text-xs font-mono overflow-x-auto max-h-48 whitespace-pre-wrap break-words border border-border">
                    {error.name}: {error.message}
                    {error.stack ? `\n\n${error.stack}` : ''}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      )
    }

    return children
  }
}

export default ErrorBoundary
