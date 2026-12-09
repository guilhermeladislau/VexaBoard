# VexaBoard Design System

## Design Direction

- **Mode:** `Operate` — dense, calm, high-contrast workspace for repeated daily authoring and learning sessions, following the `open.maic.chat` Agent Workbench layout (`WorkspaceRail` + `WorkspaceHome` / split Chat & Classroom panes).
- **Color Strategy:** Restrained neutral slate/cool-paper foundation with a single editorial cobalt accent (`#1d4ed8` in light mode, `#3b82f6` / `#60a5fa` in dark mode). No purple/violet (`#722ed1`, `#7c3aed`, `#a78bfa`), no neon glow halos, no decorative `blur-3xl` background orbs, and no gradient text.

## Color Tokens

### Light Theme
- `--background` / Canvas: `#f8f9fb` → `#f2f4f8`
- `--ws-rail` (translucent rail): `rgba(255, 255, 255, 0.86)`
- `--ws-surface` (composer / controls): `rgba(255, 255, 255, 0.94)`
- `--ws-raised` (popovers / menus): `#ffffff`
- `--ws-ink`: `#0f172a` (`slate-900`)
- `--ws-ink-soft`: `#334155` (`slate-700`)
- `--ws-ink-mute`: `#64748b` (`slate-500`)
- `--ws-ink-faint`: `#94a3b8` (`slate-400`, decoration only)
- `--primary` / `--ws-accent`: `#1d4ed8` (`blue-700`)
- `--ws-accent-thread`: `rgba(29, 78, 216, 0.30)`
- `--ws-accent-wash`: `rgba(29, 78, 216, 0.08)`
- Semantic: `--ws-live: #10b981` (running), `--ws-fail: #e11d48` (error), `--wb-warning: #d97706`

### Dark Theme
- `--background` / Canvas: `#0b0f17` → `#111827`
- `--ws-rail`: `rgba(15, 23, 42, 0.78)`
- `--ws-surface`: `rgba(17, 24, 39, 0.88)`
- `--ws-raised`: `#1e293b` (`slate-800`)
- `--ws-ink`: `#f8fafc` (`slate-50`)
- `--ws-ink-soft`: `#cbd5e1` (`slate-300`)
- `--ws-ink-mute`: `#94a3b8` (`slate-400`)
- `--ws-ink-faint`: `#64748b` (`slate-500`, decoration only)
- `--primary`: `#3b82f6` (`blue-500`) / `--ws-accent`: `#60a5fa` (`blue-400`)
- `--ws-accent-thread`: `rgba(96, 165, 250, 0.34)`
- `--ws-accent-wash`: `rgba(96, 165, 250, 0.10)`

## Typography

- **UI Sans:** `'Inter Variable', ui-sans-serif, system-ui, sans-serif`
- **Monospace / Code:** `var(--font-geist-mono), ui-monospace, 'SF Mono', 'JetBrains Mono', monospace`
- **Numeric Precision:** `font-variant-numeric: tabular-nums` on timestamps, course counts, slide counts, star counts, and badges.
- **Scale & Line Heights:**
  - Display hero (mobile/headings): `clamp(26px, 2.7vw, 33px)`, `font-weight: 600`, `letter-spacing: -0.02em`, `text-wrap: balance`
  - Rail section labels: `10px`, `font-weight: 600`, uppercase, `letter-spacing: 0.145em`
  - Chat / Workbench prose: `14px` base (`--wb-prose-lh: 1.625`), `13px` secondary controls, `12px` metadata

## Geometry, Shadows & Motion

- **Radii:** Base `--radius: 0.625rem` (`10px`), composer `16px`, rail rows `8px`, pills `9999px`.
- **Elevation:** Neutral multi-layer contact shadows (`rgba(15, 23, 42, 0.04..0.07)`) in light mode and crisp `1px` hairline borders in dark mode — never colored ambient shadows.
- **Motion:** Functional state transitions (`150ms–220ms cubic-bezier(0.22, 0.61, 0.36, 1)`), explicit `transition-property` (no `transition: all`), subtle `240ms` initial load settle with full `prefers-reduced-motion` opt-out.
- **Brand Assets:**
  - Mark: `/vexaboard-mark.png` (`app/icon.svg`, `public/vexaboard-mark.svg`)
  - Light Wordmark: `/vexaboard-logo-horizontal.png` (`public/vexaboard-logo-horizontal.svg`)
  - Dark Wordmark: `/vexaboard-logo-horizontal-dark.png` (`public/vexaboard-logo-horizontal-dark.svg`)
