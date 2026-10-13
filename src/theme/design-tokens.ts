/**
 * Single source of truth for the dashboard's color/radius/transition tokens.
 * Built on Antigravity Design, UI/UX Pro Max, Frontend Design (8px grid), and Impeccable principles.
 */

/** Layer 1 — raw hex values, named by hue + Tailwind-style shade. */
export const PRIMITIVE = {
  /** IDOM Official Corporate Identity */
  idom: {
    royal: '#10069F', // Official IDOM Reflex / Deep Royal Blue
    royalDark: '#0C056E',
    royalLight: '#2563EB',
    royalGlow: '#6366F1',
    cyan: '#3EB7DE', // Official IDOM Cyan
    cyanLight: '#67E8F9',
    cyanDark: '#0284C7',
    cyanGlow: '#38BDF8',
  },
  teal: { 300: '#5EEAD4', 400: '#2DD4BF', 700: '#0F766E', 800: '#115E59' },
  orange: { 300: '#FDBA74', 500: '#F97316', 700: '#C2410C' },
  blue: { 300: '#93C5FD', 500: '#3B82F6', 600: '#2563EB', 700: '#1D4ED8', 800: '#1E40AF' },
  indigo: { 400: '#818CF8', 500: '#6366F1', 600: '#4F46E5' },
  purple: { 400: '#C084FC', 500: '#A855F7', 600: '#9333EA', 700: '#7E22CE' },
  sap: { 400: '#338DF5', 500: '#0070F2', 600: '#0059C6', 700: '#004098' },
  sky: { 400: '#38BDF8', 500: '#0EA5E9', 600: '#0284C7', 700: '#0369A1' },
  red: { 400: '#F87171', 500: '#EF4444', 600: '#DC2626' },
  green: { 400: '#4ADE80', 500: '#22C55E', 600: '#16A34A', 700: '#15803D' },
  emerald: { 400: '#34D399', 500: '#10B981', 600: '#059669', 700: '#047857' },
  amber: { 400: '#FBBF24', 500: '#F59E0B', 600: '#D97706', 700: '#B45309' },
  rose: { 400: '#FB7185', 500: '#F43F5E', 700: '#BE123C' },
  slate: {
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
  },
  /** Deep obsidian & space slate tones for dark mode surfaces */
  ink: {
    750: '#334155',
    800: '#1E293B',
    850: '#141E33',
    900: '#0F172A',
    950: '#0A0E1A',
  },
  white: '#FFFFFF',
} as const

/** Layer 2 — purpose-based roles, one value per light/dark mode. */
export const SEMANTIC = {
  light: {
    primary: PRIMITIVE.idom.royal, // #10069F IDOM Royal Blue
    primaryContrastText: PRIMITIVE.white,
    accent: PRIMITIVE.idom.cyan, // #3EB7DE IDOM Cyan
    secondary: PRIMITIVE.idom.cyanDark,
    error: PRIMITIVE.red[600],
    warning: PRIMITIVE.amber[700],
    success: PRIMITIVE.green[600],
    info: PRIMITIVE.idom.cyanDark,
    background: PRIMITIVE.slate[50],
    surface: PRIMITIVE.white,
    surfaceElevated: PRIMITIVE.white,
    textPrimary: PRIMITIVE.slate[900],
    textSecondary: PRIMITIVE.slate[600],
    border: 'rgba(15, 23, 42, 0.08)',
  },
  dark: {
    primary: PRIMITIVE.idom.cyanGlow, // #38BDF8 Luminous IDOM cyan for high dark-mode contrast
    primaryContrastText: PRIMITIVE.ink[950],
    accent: PRIMITIVE.idom.cyan,
    secondary: PRIMITIVE.idom.cyanDark,
    error: PRIMITIVE.red[400],
    warning: PRIMITIVE.amber[400],
    success: PRIMITIVE.green[400],
    info: PRIMITIVE.idom.cyanGlow,
    background: PRIMITIVE.ink[950],
    surface: PRIMITIVE.ink[900],
    surfaceElevated: PRIMITIVE.ink[850],
    textPrimary: PRIMITIVE.slate[50],
    textSecondary: PRIMITIVE.slate[400],
    border: 'rgba(255, 255, 255, 0.08)',
  },
} as const

/**
 * Domain/content palettes — task status and priority.
 */
export const STATUS_TOKEN = {
  backlog: PRIMITIVE.slate[500],
  todo: PRIMITIVE.blue[500],
  doing: PRIMITIVE.amber[500],
  blocked: PRIMITIVE.red[500],
  done: PRIMITIVE.green[600],
} as const

export const PRIORITY_TOKEN = {
  urgent: PRIMITIVE.red[500],
  high: PRIMITIVE.orange[500],
  medium: PRIMITIVE.sky[500],
  low: PRIMITIVE.slate[400],
} as const

/** Accessible foreground text tokens (WCAG AA >= 4.5:1) for chips on light and dark surfaces */
export const STATUS_TEXT_TOKEN = {
  light: {
    backlog: PRIMITIVE.slate[600],
    todo: PRIMITIVE.blue[700],
    doing: PRIMITIVE.amber[700],
    blocked: PRIMITIVE.red[600],
    done: PRIMITIVE.green[700],
  },
  dark: {
    backlog: PRIMITIVE.slate[400],
    todo: PRIMITIVE.blue[300],
    doing: PRIMITIVE.amber[400],
    blocked: PRIMITIVE.red[400],
    done: PRIMITIVE.green[400],
  },
} as const

export const PRIORITY_TEXT_TOKEN = {
  light: {
    urgent: PRIMITIVE.red[600],
    high: PRIMITIVE.orange[700],
    medium: PRIMITIVE.sky[700],
    low: PRIMITIVE.slate[600],
  },
  dark: {
    urgent: PRIMITIVE.red[400],
    high: PRIMITIVE.orange[300],
    medium: PRIMITIVE.sky[400],
    low: PRIMITIVE.slate[400],
  },
} as const

/** Layer 3 — component-level literals actually used when building the theme. */
export const COMPONENT = {
  /** Modern radius hierarchy */
  radiusDefault: 12,
  radiusCard: 14,
  radiusButton: 9,
  radiusChip: 7,
  radiusPill: 999,
  /** Kinetic micro-interaction transitions */
  transitionFast: '120ms cubic-bezier(0.16, 1, 0.3, 1)',
  transitionNormal: '200ms cubic-bezier(0.16, 1, 0.3, 1)',
  transitionSpring: '280ms cubic-bezier(0.16, 1, 0.3, 1)',
  /** Frosted glass token helper */
  backdropBlur: 'blur(20px) saturate(190%)',
  /** Multi-stop ambient diffusion shadows (Antigravity Spatial Depth) */
  shadowLight: {
    card: '0 1px 2px 0 rgba(15, 23, 42, 0.03), 0 4px 12px -2px rgba(15, 23, 42, 0.05), 0 0 0 1px rgba(15, 23, 42, 0.05)',
    cardHover: '0 12px 32px -4px rgba(16, 6, 159, 0.09), 0 4px 12px -2px rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(16, 6, 159, 0.16)',
    float: '0 20px 48px -10px rgba(15, 23, 42, 0.14), 0 8px 20px -4px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.06)',
    modal: '0 24px 60px -12px rgba(15, 23, 42, 0.20), 0 12px 28px -6px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(15, 23, 42, 0.08)',
  },
  shadowDark: {
    card: '0 0 0 1px rgba(255, 255, 255, 0.07), 0 2px 6px 0 rgba(0, 0, 0, 0.40), 0 8px 20px -2px rgba(0, 0, 0, 0.50)',
    cardHover: '0 0 0 1px rgba(56, 189, 248, 0.30), 0 12px 36px -6px rgba(0, 0, 0, 0.75), 0 0 24px -4px rgba(56, 189, 248, 0.18)',
    float: '0 0 0 1px rgba(255, 255, 255, 0.12), 0 24px 64px -12px rgba(0, 0, 0, 0.85), 0 8px 24px -4px rgba(0, 0, 0, 0.50)',
    modal: '0 0 0 1px rgba(255, 255, 255, 0.12), 0 32px 80px -16px rgba(0, 0, 0, 0.90), 0 0 32px -4px rgba(56, 189, 248, 0.12)',
  },
} as const

/** Layer 4 — typography ramp tokens aligned with DESIGN.md and .impeccable/design.json */
export const TYPOGRAPHY = {
  fontFamilySans: "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  fontFamilyMono: "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
  display: {
    fontSize: '2rem',
    lineHeight: 1.25,
    fontWeight: 700,
    letterSpacing: '-0.025em',
  },
  headline: {
    fontSize: '1.5rem',
    lineHeight: 1.3,
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  title: {
    fontSize: '1.125rem',
    lineHeight: 1.4,
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  body: {
    fontSize: '0.9375rem',
    lineHeight: 1.6,
    fontWeight: 400,
  },
  uiControl: {
    fontSize: '0.875rem',
    lineHeight: 1.5,
    fontWeight: 600,
    letterSpacing: '-0.01em',
  },
  bodyCompact: {
    fontSize: '0.8125rem',
    lineHeight: 1.5,
    fontWeight: 500,
  },
  caption: {
    fontSize: '0.75rem',
    lineHeight: 1.45,
    fontWeight: 400,
  },
  label: {
    fontSize: '0.6875rem',
    lineHeight: 1.4,
    fontWeight: 600,
    letterSpacing: '0.08em',
  },
  micro: {
    fontSize: '0.5625rem',
    lineHeight: 1.2,
    fontWeight: 500,
    letterSpacing: '0.04em',
  },
} as const

