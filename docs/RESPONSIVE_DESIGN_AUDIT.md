# Responsive design audit

The Realtime reference behavior is the target matrix:

| Width | Standard behavior |
| --- | --- |
| 1500px | Reduce dense column counts where needed. |
| 1180px | Primary grids become two columns. |
| 800px | Single-column content and wrapped filters. |
| 520px | Mobile density; table/action controls stack. |

## Verified reference surfaces

- `OperationsDashboard.module.css` already owns the 1180 / 800 / 520 transitions for the live workspace.
- `DesignSystem.module.css` owns shared 800 / 520 primitive behavior.
- `RealtimeDetail.module.css` owns detail surface transitions at 1180 / 800 / 620.
- `WorkspaceViews.module.css` now uses the standard 1500 / 1180 / 800 / 520 matrix.
- Report, settings, point-cloud, vehicle-table, and overview-statistics modules now use the same 1180 / 800 / 520 thresholds where their layouts collapse.
- Shell and detail surfaces now use 1180 / 800 / 520 for their responsive transitions; auth-only composition keeps its separate 1100 / 780 behavior.

## Legacy breakpoint inventory

The remaining page-specific breakpoint exceptions are limited to `Home` and `LoginPage` auth composition plus a few detail-only 620px rules that preserve readable evidence panels.

These are not blindly replaced because several are auth or technical-media contexts. Each breakpoint must be checked against its rendered surface before changing it. No behavior/API changes are part of this audit.

## Definition-of-done checks

- Jest: passed (8 suites, 34 tests).
- Production build: passed with Next.js 14.2.35.
- Desktop/tablet/mobile screenshots: pending an authenticated browser session (see `REALTIME_DESIGN_BASELINE.md`).
- Thai/English visual check: pending the same session; source layout now uses shared typography and control primitives.
- Legacy CSS removal: workspace aliases removed; auth/media context aliases remain intentionally scoped and are tracked in `DESIGN_SYSTEM_LEGACY_INVENTORY.md`.
