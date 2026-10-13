---
name: Dashboard
description: Precision command deck for data engineering, project management, and daily deep work
colors:
  primary: "#10069F"
  primary-dark: "#38BDF8"
  accent: "#3EB7DE"
  secondary: "#0284C7"
  sap-blue: "#0070F2"
  neutral-bg-light: "#F8FAFC"
  neutral-bg-dark: "#0A0E1A"
  surface-light: "#FFFFFF"
  surface-dark: "#0F172A"
  surface-elevated-dark: "#141E33"
  text-primary-light: "#0F172A"
  text-secondary-light: "#475569"
  text-primary-dark: "#F8FAFC"
  text-secondary-dark: "#94A3B8"
  border-light: "rgba(15, 23, 42, 0.08)"
  border-dark: "rgba(255, 255, 255, 0.08)"
  status-done: "#16A34A"
  status-doing: "#F59E0B"
  status-todo: "#3B82F6"
  status-blocked: "#EF4444"
  status-backlog: "#64748B"
  priority-urgent: "#EF4444"
  priority-high: "#F97316"
  priority-medium: "#0EA5E9"
  priority-low: "#94A3B8"
typography:
  display:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.015em"
  body:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  ui-control:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  body-compact:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "normal"
  caption:
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "normal"
  label:
    fontFamily: "'Fira Code', ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.08em"
  micro:
    fontFamily: "'Fira Code', ui-monospace, monospace"
    fontSize: "0.5625rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  xs: "2px"
  sm: "7px"
  md: "9px"
  lg: "12px"
  card: "14px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.md}"
    padding: "8px 18px"
  button-warning:
    backgroundColor: "{colors.status-doing}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.md}"
    padding: "8px 18px"
  card-surface:
    backgroundColor: "{colors.surface-light}"
    rounded: "{rounded.card}"
    padding: "20px 24px"
  chip-status:
    rounded: "{rounded.sm}"
    padding: "2px 8px"
    height: "22px"
---

# Design System: Dashboard

## Overview

**Creative North Star: "The Engineering Command Deck"**

The Engineering Command Deck treats the workspace as a high-precision instrumentation terminal. Designed for data engineers, technical consultants, SAP specialists, and project directors, every pixel communicates architectural authority, rigorous operational density, and quiet elegance. The interface balances high data visibility with cognitive calm, ensuring operators can navigate heavy analytical backlogs without visual fatigue.

The aesthetic voice is Refined Industrial Precision. We firmly reject generic "AI-slop" conventions: muddy purple gradients, nested cards inside cards, claustrophobic margins, and decorative zero-offset neon glow halos. Information hierarchy is established through intentional 8px rhythm, deliberate typographic contrast, and crisp 1px boundary lines rather than heavy drop shadows.

**Key Characteristics:**
- **Authoritative Palette:** Built upon official IDOM Reflex Royal and Signal Cyan, paired with deep obsidian slate and crisp whites.
- **Micro-Typographic Rigor:** *Plus Jakarta Sans* delivers humanized, legible readability while *Fira Code* guarantees twitch-free, monospace tabular stability for all numerical metrics.
- **Multi-Stop Ambient Diffusion:** Subtle, layered depth that elevates cards upon user interaction without muddying dark-mode contrast.
- **Execution Over Clutter:** Uncompromised bias toward execution—distilling views to what matters now and delegating historical telemetry to dedicated analytical screens.

## Colors

The palette balances authoritative corporate heritage with high-contrast, luminous digital instrumentation.

### Primary
- **IDOM Reflex Royal** (`#10069F`): Anchor color in light mode. Applied to active navigation headers, primary action buttons, brand badges, and dominant chart trends.
- **Luminous Cyan** (`#38BDF8`): Emissive primary in dark mode. Provides exceptional contrast on dark obsidian surfaces (`#0F172A`), active indicator dots, and focused interactive states.

### Secondary
- **Signal Cyan** (`#3EB7DE`): Official IDOM corporate secondary hue. Used for informative chips, progress accents, subtle borders, and secondary highlights.
- **SAP Enterprise Blue** (`#0070F2`): Dedicated domain identifier for SAP enterprise assets, integration pipelines, and corporate connector badges.
- **Deep Cyan** (`#0284C7`): Supporting shade for hover states and secondary action borders in light mode.

### Neutral
- **Slate 50** (`#F8FAFC`): Canvas background in light mode. Crisp, clean, and glare-free.
- **Slate 900** (`#0F172A`): Primary text color in light mode; surface paper container in dark mode.
- **Ink 950** (`#0A0E1A`): Deep space obsidian background in dark mode.
- **Ink 850** (`#141E33`): Elevated container surface for dark mode popovers, modals, and tooltips.
- **Hairline Divider Light** (`rgba(15, 23, 42, 0.08)`): Structural hairline border framing cards and data rows.
- **Hairline Divider Dark** (`rgba(255, 255, 255, 0.08)`): Luminous border delimiting dark surfaces without visual noise.

### Named Rules
**The Rarity Rule.** Signal Cyan is used on ≤10% of any given screen. Its rarity is the point: reserve vibrant saturation for active timers, primary calls-to-action, and critical alerts.
**The Theme Inversion Rule.** In light mode, IDOM Reflex Royal provides deep structural authority; in dark mode, Luminous Cyan takes over as the high-contrast emissive primary against deep obsidian.

## Typography

**Display Font:** Plus Jakarta Sans (with system-ui, -apple-system, sans-serif)
**Body Font:** Plus Jakarta Sans (with system-ui, -apple-system, sans-serif)
**Label/Mono Font:** Fira Code (with ui-monospace, SFMono-Regular, Menlo, monospace)

**Character:** Plus Jakarta Sans offers geometric precision with friendly humanist apertures, keeping high-density task lists readable at small scales. Fira Code provides unmistakable tabular mechanics for numbers, timestamps, and metric units.

### Hierarchy
- **Display** (Bold 700, 2rem / 32px, line-height 1.25, tracking -0.025em): Used for primary page titles and completion milestone summaries. Text-wrap balance applied.
- **Headline** (Bold 700, 1.5rem / 24px, line-height 1.3, tracking -0.02em): Section headers, modal titles, and major KPI metrics.
- **Title** (SemiBold 600, 1.125rem / 18px, line-height 1.4, tracking -0.015em): Task card titles, board column headers, and dialog headers.
- **Body** (Regular 400, 0.9375rem / 15px, line-height 1.6, tracking normal): Task descriptions, dialog notes, and system messages. Max line length capped at 65–75ch.
- **UI Control** (SemiBold 600, 0.875rem / 14px, line-height 1.5, tracking -0.01em): Button labels, form inputs, navigation tabs, and select dropdowns.
- **Body Compact** (Medium 500, 0.8125rem / 13px, line-height 1.5, tracking normal): Dense task rows, metadata lists, and secondary list descriptions.
- **Caption** (Regular 400, 0.75rem / 12px, line-height 1.45, tracking normal): Helper text, tooltips, secondary timestamps, and keyboard shortcut legends.
- **Label** (SemiBold 600, 0.6875rem / 11px, tracking 0.08em, uppercase): Fira Code overlines, status indicators, and keyboard shortcut chips.

### Named Rules
**The Tabular Numerals Rule.** Any number that updates, calculates, or compares (timers, completion rates, task counts, cycle days) must render in Fira Code with tabular figures to eliminate visual twitching.
**The Eyebrow Ban Rule.** Do not place redundant micro-labels or kickers above primary headings. The headline carries its own visual hierarchy.

## Layout

The spatial system follows an 8px base rhythm grid (`xs: 4px`, `sm: 8px`, `md: 16px`, `lg: 24px`, `xl: 32px`), with micro-adjustments strictly on 4px increments.

- **Desktop Shell (`md` breakpoint and above):** Collapsible 232px left navigation drawer, persistent sticky topbar (min-height 64px), and fluid responsive workspace with max-width containment (up to 1600px).
- **Multi-Column Workspaces:** High-density split views (e.g. 1.6fr focus column : 1fr context column on Today; flexible responsive Kanban columns on Board).
- **Responsive Stacking:** Sub-`md` viewports collapse multi-column layouts into clean linear stacks with full-width action drawers.

## Elevation & Depth

The design system employs **Multi-stop ambient diffusion**. Surfaces do not use harsh, single-point black drop shadows or flat un-bordered edges. Elevation is established through crisp 1px hairline borders combined with soft, multi-layered diffuse ambient light.

### Shadow Vocabulary
- **Card Surface Light** (`0 1px 2px 0 rgba(15, 23, 42, 0.03), 0 4px 12px -2px rgba(15, 23, 42, 0.05), 0 0 0 1px rgba(15, 23, 42, 0.05)`): Resting state for content panels.
- **Card Hover Light** (`0 12px 32px -4px rgba(16, 6, 159, 0.09), 0 4px 12px -2px rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(16, 6, 159, 0.16)`): Applied during mouse hover on interactive cards and task rows.
- **Card Surface Dark** (`0 0 0 1px rgba(255, 255, 255, 0.07), 0 2px 6px 0 rgba(0, 0, 0, 0.40), 0 8px 20px -2px rgba(0, 0, 0, 0.50)`): Resting card elevation on deep obsidian.
- **Card Hover Dark** (`0 0 0 1px rgba(56, 189, 248, 0.30), 0 12px 36px -6px rgba(0, 0, 0, 0.75), 0 0 24px -4px rgba(56, 189, 248, 0.18)`): Subtle cyan aura and depth expansion upon hover.
- **Floating Modals** (`0 24px 60px -12px rgba(15, 23, 42, 0.20), 0 0 0 1px rgba(15, 23, 42, 0.08)`): Command palette and task inspection dialogs.

### Named Rules
**The Elevation Singularity Rule.** Declare elevation once per surface: either a crisp 1px border or a soft diffuse shadow, never a thick colored border combined with wide offset shadows.
**The No-Halo Rule.** Zero-offset colored glow halos are rejected. Depth is conveyed through directional soft diffusion and subtle border contrast.

## Shapes

Form geometry favors clean modern corners with proportional radius hierarchy:
- **Chips & Badges:** 7px radius (`sm`)
- **Buttons & Form Controls:** 9px radius (`md`)
- **Inputs & Default Elements:** 12px radius (`lg`)
- **Cards & Content Panels:** 14px radius (`card`)
- **Pills & Status Dots:** 999px radius (`pill`)

**The Card Nesting Ban.** Never nest bordered cards inside other bordered cards. Group secondary content with clean negative space, dividers, or subtle surface tint shifts instead of adding another border tier.

## Components

### Buttons
- **Shape:** Refined soft rectangle (9px radius).
- **Primary:** IDOM Reflex Royal (`#10069F`) in light mode; Luminous Cyan (`#38BDF8`) with dark ink text in dark mode. Padding `8px 18px`, font-weight 600.
- **Focus Timer / Warning Action:** Amber Accent (`#F59E0B`), padding `8px 18px`, text-transform none, font-weight 600.
- **Hover / Focus:** Snappy 120ms ease-out transform (`translateY(-1px)`), subtle elevation increase, and clean 2px focus ring.

### Chips & Badges
- **Style:** Compact 20-22px height, 7px radius, hairline border with 8-12% alpha tinted background matching the semantic role.
- **State:** Outlined with active status pulses on urgent items; monospace labels (`Fira Code`).

### Cards / Containers
- **Corner Style:** 14px radius (`radiusCard`).
- **Background:** White (`#FFFFFF`) in light mode; Ink 900 (`#0F172A`) with 88% alpha in dark mode.
- **Border:** 1px hairline border (`divider`).
- **Internal Padding:** `20px` to `24px` on desktop, `16px` on mobile.

### Inputs & Fields
- **Style:** 12px radius, hairline border, subtle background tint on hover.
- **Focus:** 1px border highlight shift (`primary.main`) with no abrupt layout jumps.

### Navigation
- **Sidebar:** 232px drawer with grouped sections (Trabajo, Análisis, Gestionar), active indicators with colored dot signals and subtle alpha backgrounds.
- **Command Palette:** Keyboard-first modal (`Cmd/Ctrl+K`) with fuzzy search and monospace hotkey badges.

### Signature Component: The Daily Focus Launcher
- Integrated header strip hosting task progress meter, high-density status chips (overdue, WIP, streak), project scope selector, and the single-click "Iniciar Enfoque" button.

## Do's and Don'ts

### Do:
- **Do** format all metrics, timers, and numeric counts with `Fira Code` using tabular numbers.
- **Do** reserve Signal Cyan for ≤10% of the screen area to maximize signal value.
- **Do** use 8px spacing increments for layout containers and 4px for fine typography alignments.
- **Do** test high-contrast readability in both light (`#F8FAFC`) and dark (`#0A0E1A`) modes.
- **Do** preserve the 120–200ms cubic-bezier transition curve on all interactive hover states.

### Don't:
- **Don't** nest cards inside cards; separate sub-elements using whitespace and tonal tints.
- **Don't** use decorative purple gradients, glowing neon halos, or faux glassmorphism blurs without structural purpose.
- **Don't** place uppercase overline kickers or redundant micro-labels above primary headings.
- **Don't** mix multiple font families outside the designated *Plus Jakarta Sans* and *Fira Code* pairing.
- **Don't** add colored left/right thick borders on list items or alerts above 1px.
