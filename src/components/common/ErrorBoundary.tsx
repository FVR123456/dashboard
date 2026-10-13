import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import { Stack } from '@/components/ui'
import Collapse from '@mui/material/Collapse'
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined'
import RefreshIcon from '@mui/icons-material/Refresh'
import HomeIcon from '@mui/icons-material/Home'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'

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
    // Log safe error telemetry without crashing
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
        <Box
          sx={{
            minHeight: '80vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            p: 3,
          }}
        >
          <Paper
            elevation={0}
            sx={{
              maxWidth: 520,
              width: '100%',
              p: { xs: 3, sm: 4 },
              borderRadius: 3,
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: (theme) =>
                theme.palette.mode === 'dark'
                  ? '0 12px 32px rgba(0,0,0,0.5)'
                  : '0 12px 32px rgba(15,23,42,0.08)',
              textAlign: 'center',
            }}
          >
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                bgcolor: (theme) =>
                  theme.palette.mode === 'dark'
                    ? 'rgba(239, 68, 68, 0.16)'
                    : 'rgba(239, 68, 68, 0.1)',
                color: 'error.main',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 2.5,
              }}
            >
              <ErrorOutlinedIcon sx={{ fontSize: 36 }} />
            </Box>

            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>
              ¡Ups! Algo no salió como esperábamos
            </Typography>

            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mb: 3.5, lineHeight: 1.6 }}
            >
              La aplicación ha detectado un problema inesperado en esta vista. Puedes intentar
              recargar la página o regresar al inicio para continuar trabajando.
            </Typography>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              justifyContent="center"
              sx={{ mb: 2 }}
            >
              <Button
                variant="contained"
                color="primary"
                startIcon={<RefreshIcon />}
                onClick={this.handleReload}
                sx={{
                  px: 2.5,
                  py: 1,
                  fontWeight: 600,
                  textTransform: 'none',
                  borderRadius: 2,
                }}
              >
                Recargar
              </Button>
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<HomeIcon />}
                onClick={this.handleGoHome}
                sx={{
                  px: 2.5,
                  py: 1,
                  fontWeight: 600,
                  textTransform: 'none',
                  borderRadius: 2,
                  borderColor: 'divider',
                }}
              >
                Volver al inicio
              </Button>
            </Stack>

            {error?.message && (
              <Box sx={{ mt: 2, textAlign: 'left' }}>
                <Button
                  size="small"
                  color="inherit"
                  onClick={this.toggleDetails}
                  endIcon={
                    <ExpandMoreIcon
                      sx={{
                        transform: showDetails ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  }
                  sx={{
                    textTransform: 'none',
                    fontSize: '0.8rem',
                    color: 'text.secondary',
                    mx: 'auto',
                    display: 'flex',
                  }}
                >
                  {showDetails ? 'Ocultar detalles técnicos' : 'Ver detalles técnicos'}
                </Button>
                <Collapse in={showDetails}>
                  <Box
                    component="pre"
                    sx={{
                      mt: 1.5,
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: (theme) =>
                        theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.4)' : 'grey.100',
                      color: 'error.main',
                      fontSize: '0.75rem',
                      fontFamily: 'monospace',
                      overflowX: 'auto',
                      maxHeight: 180,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    {error.name}: {error.message}
                    {error.stack ? `\n\n${error.stack}` : ''}
                  </Box>
                </Collapse>
              </Box>
            )}
          </Paper>
        </Box>
      )
    }

    return children
  }
}

export default ErrorBoundary
