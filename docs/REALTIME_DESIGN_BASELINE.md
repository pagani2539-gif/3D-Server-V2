# Realtime Design Baseline — Phase 0

Status: source baseline captured; authenticated runtime screenshots pending.

This document freezes the visual contract for the `/live` Realtime workspace
before the next design-system phase changes the source structure. It is based
on the effective rules in `OperationsDashboard`, `RealtimeDetail`,
`PointCloudViewer`, and `AppShell`.

## Runtime capture matrix

The application requires a session token before `AppShell` and
`OperationsDashboard` render. The repository currently has no approved test
session available to this task, so screenshots must be captured after an
authorized operator opens the running app or supplies a test token through the
normal login flow.

| Viewport | Thai | English | Target artifact |
|---|---|---|---|
| Desktop 1440×900 | pending | pending | `docs/baseline/realtime/desktop-{th,en}.png` |
| Tablet 1024×768 | pending | pending | `docs/baseline/realtime/tablet-{th,en}.png` |
| Mobile 390×844 | pending | pending | `docs/baseline/realtime/mobile-{th,en}.png` |

No visual code or authentication behavior is changed to bypass this capture.

## Page ownership

| Surface | Component | Style owner |
|---|---|---|
| Application shell | `AppShell` | `web/styles/AppShell.module.css` |
| Realtime workspace | `OperationsDashboard` | `web/styles/OperationsDashboard.module.css` |
| Point cloud controls | `PointCloudViewer` | `web/styles/PointCloudViewer.module.css` |
| Recent vehicle table | `VehicleTransactionTable` | `web/styles/VehicleTransactionTable.module.css` |
| Vehicle detail dialog | `TransactionDetailDialog` | `web/styles/RealtimeDetail.module.css` |
| Global tokens | `_app` | `web/styles/globals.css` |

## Effective visual contract

### Workspace canvas

- Font: `var(--font-ui)` → `LINE Seed Sans TH`, `Segoe UI`, sans-serif.
- Canvas: `var(--ds-color-background)` → `#f6f7f8`.
- Standard surface: `var(--ds-color-surface)` → `#ffffff`.
- Main text: `var(--ds-color-foreground)` → `#111111`.
- Secondary text: `var(--ds-color-foreground-secondary)` → `#475569`.
- Muted text: `var(--ds-color-foreground-muted)` → `#64748b`.
- Border: `var(--ds-color-border-default)` → `#e2e8f0`.
- Standard card radius: `var(--ds-radius-card)` → `12px`.
- Small radius: `var(--ds-radius-card-sm)` → `8px`.
- Control radius: `var(--ds-radius-control)` → `3px`.
- Standard card shadow: `var(--ds-shadow-card)` → `none`.
- Dialog shadow: `var(--ds-shadow-overlay)` → `0 24px 70px rgb(15 23 42 / .28)`.

### Typography scale

| Role | Token / value |
|---|---|
| Page title | `--ds-font-size-page-title`, tight line-height |
| Section title | `--ds-font-size-section-title` (`1rem`) |
| Body | `--ds-font-size-body` (`.875rem`) |
| Body small | `--ds-font-size-body-sm` (`.75rem`) |
| Label | `--ds-font-size-label` (`.625rem`) |
| Detail title | `--ds-font-size-detail-title` (`1.25rem`) |
| Detail value | `--ds-font-size-detail-value` (`1.125rem`) |
| Body weight | `400` |
| Label weight | `600` |
| Heading weight | `700` |
| Value weight | `800` |

### Semantic statuses

| Meaning | Text/border | Background |
|---|---|---|
| Complete | `--ds-color-status-success` (`#15803d`) | `--ds-color-status-success-bg` |
| Processing/live | `--ds-color-status-processing` (`#2563eb`) | `--ds-color-status-processing-bg` |
| Review/warning | `--ds-color-status-warning` (`#b45309`) | `--ds-color-status-warning-bg` |
| Error/not read | `--ds-color-status-error` (`#b91c1c`) | `--ds-color-status-error-bg` |
| Waiting/unknown | `--ds-color-status-unknown` (`#475569`) | `--ds-color-status-unknown-bg` |

### Realtime media context

The point-cloud and camera surfaces intentionally remain technical/dark while
the workspace shell stays light:

- Chrome: `--ds-realtime-chrome` → `#050505`.
- Media surface: `--ds-realtime-media-surface` → `#020b14`.
- Technical border: `--ds-realtime-border` → `#1f2937`.
- Header foreground: `--ds-realtime-header-foreground` → `#f8fafc`.
- Point-cloud surface: `--ds-realtime-point-cloud-surface` → `#e8eff3`.

## Layout contract

- Workspace gap: `--ds-realtime-gap` (`14px`).
- Point cloud height: `--ds-realtime-point-cloud-height` (`492px`).
- Camera card height: `--ds-camera-card-height` (`239px`).
- Camera header height: `--ds-camera-header-height` (`42px`).
- Camera media height: `--ds-camera-view-height` (`195px`).
- Breakpoints currently used by Realtime: `1500px`, `1180px`, `800px`, `520px`.
- Mobile must stack point cloud, vehicle summary, cameras, and recent table.

## Legacy/orphan inventory

These files contain older declarations that must not be treated as new design
tokens during later phases:

- `OperationsDashboard.module.css`: old dark dashboard block followed by the
  effective component-owned realtime layout.
- `AppShell.module.css`: old dark shell block followed by the light shell
  contract.
- `OverviewStatistics.module.css`: old dark overview block followed by the
  workspace contract.
- `WorkspaceViews.module.css`: minified legacy report block plus later semantic
  and component rules.
- `TransactionsView.module.css`: compact legacy table block plus final token
  rules.
- `RealtimeDetail.module.css`: multiple historical detail overrides.

Phase 3 and Phase 6 must remove these duplicate declarations after the runtime
screenshots are captured. They are intentionally not deleted in Phase 0.

## Phase 0 exit criteria

- [x] Source ownership and effective token mapping documented.
- [x] Runtime authentication requirement documented.
- [ ] Desktop/tablet/mobile screenshots in Thai and English.
- [ ] Computed styles recorded from an authenticated browser session.
- [ ] Screenshot paths added to this document.
