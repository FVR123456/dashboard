/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  corePlugins: {
    // Desactivamos el reset agresivo (preflight) para garantizar coexistencia 100% limpia con Material-UI (MUI v6)
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border, 214 32% 91%))',
        input: 'hsl(var(--input, 214 32% 91%))',
        ring: 'hsl(var(--ring, 244 93% 32%))',
        background: 'hsl(var(--background, 0 0% 100%))',
        foreground: 'hsl(var(--foreground, 222 47% 11%))',
        primary: {
          DEFAULT: 'hsl(var(--primary, 244 93% 32%))',
          foreground: 'hsl(var(--primary-foreground, 210 40% 98%))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary, 194 72% 56%))',
          foreground: 'hsl(var(--secondary-foreground, 222 47% 11%))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive, 0 84% 60%))',
          foreground: 'hsl(var(--destructive-foreground, 210 40% 98%))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted, 210 40% 96%))',
          foreground: 'hsl(var(--muted-foreground, 215 16% 47%))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent, 194 72% 56%))',
          foreground: 'hsl(var(--accent-foreground, 222 47% 11%))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover, 0 0% 100%))',
          foreground: 'hsl(var(--popover-foreground, 222 47% 11%))',
        },
        card: {
          DEFAULT: 'hsl(var(--card, 0 0% 100%))',
          foreground: 'hsl(var(--card-foreground, 222 47% 11%))',
        },
        chart: {
          1: 'var(--chart-1, #10069F)',
          2: 'var(--chart-2, #3EB7DE)',
          3: 'var(--chart-3, #0284C7)',
          4: 'var(--chart-4, #10B981)',
          5: 'var(--chart-5, #F59E0B)',
          'line-primary': 'var(--chart-line-primary, #10069F)',
          'tooltip-background': 'var(--chart-tooltip-background, rgba(255, 255, 255, 0.96))',
          'tooltip-foreground': 'var(--chart-tooltip-foreground, #0f172a)',
          'tooltip-muted': 'var(--chart-tooltip-muted, #64748b)',
          'tooltip-border': 'var(--chart-tooltip-border, rgba(15, 23, 42, 0.12))',
        },
        idom: {
          navy: '#10069F',
          cyan: '#3EB7DE',
        },
      },
      borderRadius: {
        lg: 'var(--radius, 12px)',
        md: 'calc(var(--radius, 12px) - 2px)',
        sm: 'calc(var(--radius, 12px) - 4px)',
      },
    },
  },
  plugins: [],
}
