import { createTheme, alpha, type Theme } from '@mui/material/styles'
import {
  COMPONENT,
  PRIORITY_TEXT_TOKEN,
  PRIORITY_TOKEN,
  SEMANTIC,
  STATUS_TEXT_TOKEN,
  STATUS_TOKEN,
  TYPOGRAPHY,
} from './design-tokens'

/**
 * Tokens del design system basados en la identidad grafica oficial de IDOM
 * elevados con las directrices de Antigravity Design, UI/UX Pro Max, Frontend Design y Impeccable:
 * - Primario Claro: Azul Marino Reflex IDOM #10069F
 * - Primario Oscuro: Cian Luminoso #38BDF8 (alto contraste y profundidad)
 * - Acento Secundario: Cian IDOM #3EB7DE
 * - Profundidad Z: Superficies obsidianas transparentes, desenfoque gaussiano y sombras difusas.
 */
export const BRAND = {
  primaryLight: SEMANTIC.light.primary,
  primaryDark: SEMANTIC.dark.primary,
  accentLight: SEMANTIC.light.accent,
  accentDark: SEMANTIC.dark.accent,
} as const

export const STATUS_COLOR: Record<string, string> = STATUS_TOKEN

export const PRIORITY_COLOR: Record<string, string> = PRIORITY_TOKEN

export const STATUS_TEXT_COLOR = STATUS_TEXT_TOKEN

export const PRIORITY_TEXT_COLOR = PRIORITY_TEXT_TOKEN

export const mono = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace"
const sans = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

export const GLASS = {
  light: {
    background: 'rgba(255, 255, 255, 0.86)',
    border: 'rgba(15, 23, 42, 0.07)',
    backdropFilter: COMPONENT.backdropBlur,
    WebkitBackdropFilter: COMPONENT.backdropBlur,
  },
  dark: {
    background: 'rgba(15, 23, 42, 0.84)',
    border: 'rgba(255, 255, 255, 0.08)',
    backdropFilter: COMPONENT.backdropBlur,
    WebkitBackdropFilter: COMPONENT.backdropBlur,
  },
} as const

export const SHADOWS = {
  light: COMPONENT.shadowLight,
  dark: COMPONENT.shadowDark,
} as const

export function buildTheme(mode: 'light' | 'dark'): Theme {
  const dark = mode === 'dark'
  const s = dark ? SEMANTIC.dark : SEMANTIC.light
  const primary = s.primary
  const accent = s.accent

  const theme = createTheme({
    palette: {
      mode,
      primary: { main: primary, contrastText: s.primaryContrastText },
      secondary: { main: s.secondary },
      warning: { main: s.warning },
      error: { main: s.error },
      success: { main: s.success },
      info: { main: s.info },
      background: {
        default: s.background,
        paper: s.surface,
      },
      text: {
        primary: s.textPrimary,
        secondary: s.textSecondary,
      },
      divider: s.border,
    },
    shape: { borderRadius: COMPONENT.radiusDefault },
    typography: {
      fontFamily: sans,
      h1: { fontSize: '2rem', fontWeight: 700, letterSpacing: '-0.025em', textWrap: 'balance' },
      h2: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', textWrap: 'balance' },
      h3: { fontSize: TYPOGRAPHY.title.fontSize, fontWeight: TYPOGRAPHY.title.fontWeight, lineHeight: TYPOGRAPHY.title.lineHeight, letterSpacing: TYPOGRAPHY.title.letterSpacing, textWrap: 'balance' },
      h4: { fontSize: TYPOGRAPHY.title.fontSize, fontWeight: 600, letterSpacing: '-0.01em' },
      h5: { fontSize: TYPOGRAPHY.body.fontSize, fontWeight: 600 },
      h6: { fontSize: '0.9375rem', fontWeight: 600 },
      body1: { fontSize: TYPOGRAPHY.body.fontSize, lineHeight: TYPOGRAPHY.body.lineHeight },
      body2: { fontSize: TYPOGRAPHY.uiControl.fontSize, lineHeight: TYPOGRAPHY.uiControl.lineHeight },
      button: {
        fontSize: TYPOGRAPHY.uiControl.fontSize,
        lineHeight: TYPOGRAPHY.uiControl.lineHeight,
        textTransform: 'none',
        fontWeight: TYPOGRAPHY.uiControl.fontWeight,
        letterSpacing: TYPOGRAPHY.uiControl.letterSpacing,
      },
      caption: { fontSize: TYPOGRAPHY.caption.fontSize, lineHeight: TYPOGRAPHY.caption.lineHeight },
      overline: {
        fontFamily: mono,
        fontSize: '0.6875rem',
        fontWeight: 600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
      },
    },
  })

  return createTheme(theme, {
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          '*, *::before, *::after': { boxSizing: 'border-box' },
          html: { WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' },
          body: { overflowWrap: 'anywhere' },
          'h1, h2, h3, h4, h5, h6': { textWrap: 'balance' },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important',
              animationIterationCount: '1 !important',
              scrollBehavior: 'auto !important',
            },
            '*:not([role="dialog"]):not([role="alert"]):not(.MuiTooltip-popper)': {
              transform: 'none !important',
            },
          },
          '::selection': { background: alpha(primary, 0.24) },
          '*::-webkit-scrollbar': { width: 5, height: 5 },
          '*::-webkit-scrollbar-track': { background: 'transparent' },
          '*::-webkit-scrollbar-thumb': {
            background: alpha(theme.palette.text.secondary, 0.20),
            borderRadius: 999,
            transition: 'background 150ms ease',
          },
          '*::-webkit-scrollbar-thumb:hover': {
            background: alpha(primary, 0.50),
          },
          '@keyframes pulseRadar': {
            '0%': { transform: 'scale(0.95)', boxShadow: `0 0 0 0 ${alpha(s.error, 0.7)}` },
            '70%': { transform: 'scale(1)', boxShadow: `0 0 0 6px ${alpha(s.error, 0)}` },
            '100%': { transform: 'scale(0.95)', boxShadow: `0 0 0 0 ${alpha(s.error, 0)}` },
          },
          '@keyframes pulseRadarGreen': {
            '0%': { transform: 'scale(0.95)', boxShadow: `0 0 0 0 ${alpha(s.success, 0.7)}` },
            '70%': { transform: 'scale(1)', boxShadow: `0 0 0 6px ${alpha(s.success, 0)}` },
            '100%': { transform: 'scale(0.95)', boxShadow: `0 0 0 0 ${alpha(s.success, 0)}` },
          },
        },
      },
      MuiPaper: { defaultProps: { elevation: 0 } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            border: `1px solid ${theme.palette.divider}`,
            backgroundImage: 'none',
            borderRadius: COMPONENT.radiusCard,
            boxShadow: dark ? COMPONENT.shadowDark.card : COMPONENT.shadowLight.card,
            transition: `border-color ${COMPONENT.transitionNormal}, box-shadow ${COMPONENT.transitionNormal}, transform ${COMPONENT.transitionNormal}`,
            '&:hover': {
              borderColor: dark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(16, 6, 159, 0.22)',
              boxShadow: dark ? COMPONENT.shadowDark.cardHover : COMPONENT.shadowLight.cardHover,
              transform: 'translateY(-2px)',
            },
          },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundColor: dark ? 'rgba(10, 14, 26, 0.85)' : 'rgba(255, 255, 255, 0.85)',
            backdropFilter: COMPONENT.backdropBlur,
            WebkitBackdropFilter: COMPONENT.backdropBlur,
            borderBottom: `1px solid ${theme.palette.divider}`,
            color: theme.palette.text.primary,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: dark ? 'rgba(10, 14, 26, 0.94)' : 'rgba(255, 255, 255, 0.94)',
            backdropFilter: COMPONENT.backdropBlur,
            WebkitBackdropFilter: COMPONENT.backdropBlur,
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: COMPONENT.radiusButton,
            transition: `all ${COMPONENT.transitionFast}`,
            '&:focus-visible': {
              outline: `2px solid ${primary}`,
              outlineOffset: 2,
            },
            '&:active': {
              transform: 'scale(0.98)',
            },
          },
          sizeSmall: { minHeight: 32, px: 1.25 },
          sizeMedium: { minHeight: 38, px: 1.75 },
          contained: {
            boxShadow: dark
              ? `0 0 16px -2px rgba(56, 189, 248, 0.30)`
              : `0 2px 8px -1px rgba(16, 6, 159, 0.28)`,
            '&:hover': {
              transform: 'translateY(-1px)',
              boxShadow: dark
                ? `0 4px 20px -2px rgba(56, 189, 248, 0.45)`
                : `0 6px 18px -2px rgba(16, 6, 159, 0.35)`,
            },
          },
          outlined: {
            borderColor: dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.12)',
            '&:hover': {
              borderColor: primary,
              backgroundColor: alpha(primary, 0.06),
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            transition: `all ${COMPONENT.transitionFast}`,
            '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: 2 },
            '&:active': { transform: 'scale(0.92)' },
            '@media (pointer: coarse)': {
              minWidth: 44,
              minHeight: 44,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
            borderRadius: COMPONENT.radiusChip,
            transition: `all ${COMPONENT.transitionFast}`,
          },
          sizeSmall: { height: 22, fontSize: '0.7188rem' },
          label: { paddingInline: 8 },
        },
      },
      MuiTooltip: {
        defaultProps: { arrow: true, enterDelay: 300 },
        styleOverrides: {
          tooltip: {
            fontSize: '0.75rem',
            backgroundColor: dark ? 'rgba(15, 23, 42, 0.94)' : 'rgba(15, 23, 42, 0.92)',
            backdropFilter: 'blur(16px) saturate(180%)',
            WebkitBackdropFilter: 'blur(16px) saturate(180%)',
            border: `1px solid ${dark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.18)'}`,
            boxShadow: dark ? '0 12px 28px -4px rgba(0, 0, 0, 0.7)' : '0 8px 20px -4px rgba(15, 23, 42, 0.2)',
            borderRadius: 7,
          },
        },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: COMPONENT.radiusDefault,
            transition: `all ${COMPONENT.transitionNormal}`,
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: dark ? 'rgba(56, 189, 248, 0.4)' : 'rgba(16, 6, 159, 0.35)',
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: primary,
              boxShadow: `0 0 0 3px ${alpha(primary, 0.15)}`,
            },
          },
          input: {
            fontSize: TYPOGRAPHY.uiControl.fontSize,
            lineHeight: TYPOGRAPHY.uiControl.lineHeight,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            border: `1px solid ${dark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)'}`,
            backgroundImage: 'none',
            borderRadius: COMPONENT.radiusCard + 2,
            backgroundColor: dark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(255, 255, 255, 0.95)',
            backdropFilter: COMPONENT.backdropBlur,
            WebkitBackdropFilter: COMPONENT.backdropBlur,
            boxShadow: dark ? COMPONENT.shadowDark.modal : COMPONENT.shadowLight.modal,
          },
        },
      },
      MuiPopover: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          paper: {
            border: `1px solid ${dark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)'}`,
            backgroundImage: 'none',
            borderRadius: COMPONENT.radiusDefault,
            backgroundColor: dark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)',
            backdropFilter: COMPONENT.backdropBlur,
            WebkitBackdropFilter: COMPONENT.backdropBlur,
            boxShadow: dark ? COMPONENT.shadowDark.float : COMPONENT.shadowLight.float,
          },
        },
      },
      MuiMenu: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          paper: {
            border: `1px solid ${dark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)'}`,
            backgroundImage: 'none',
            borderRadius: COMPONENT.radiusDefault,
            backgroundColor: dark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)',
            backdropFilter: COMPONENT.backdropBlur,
            WebkitBackdropFilter: COMPONENT.backdropBlur,
            boxShadow: dark ? COMPONENT.shadowDark.float : COMPONENT.shadowLight.float,
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: COMPONENT.radiusButton,
            transition: `all ${COMPONENT.transitionFast}`,
            '&:focus-visible': { outline: `2px solid ${primary}`, outlineOffset: -2 },
            '&:hover': {
              transform: 'translateX(2px)',
            },
          },
        },
      },
      MuiLinearProgress: { styleOverrides: { root: { borderRadius: 999, height: 6 } } },
      MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 44 } } },
    },
  })
}
