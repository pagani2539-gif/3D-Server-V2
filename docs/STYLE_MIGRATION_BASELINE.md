# Web Style Migration Baseline

Captured before migrating `web/styles/adidas-overrides.css`.

## Guardrails

- Preserve the current visual result before making any redesign.
- Do not change React behavior, API calls, routes, payloads, or backend code.
- Move one component family at a time.
- Validate each phase before removing its legacy selectors.
- Keep unrelated workspace changes untouched.

## Current global loading

`web/pages/_app.js` currently loads:

1. `web/styles/globals.css`
2. `web/styles/adidas-overrides.css`

Component styles are loaded through CSS Modules.

## Legacy stylesheet inventory

- Lines: 2,203
- Size: 93,571 bytes
- `!important` declarations: 858
- CSS-module fragment selectors (`[class*="..."]`): 1,053
- Media queries: 26

Selector-family occurrences:

| Family | Occurrences |
| --- | ---: |
| OperationsDashboard | 495 |
| RealtimeDetail | 142 |
| WorkspaceViews | 70 |
| OverviewStatistics | 64 |
| TransactionsView | 54 |
| LoginPage | 51 |
| AppShell | 48 |
| SystemSettingsView | 42 |
| PointCloudViewer | 23 |
| VehicleTransactionTable | 17 |
| LoginFormV2 | 13 |
| OverviewVehicle | 13 |
| SystemSettingsExtras | 10 |
| OverviewConfig | 2 |

## Realtime media baseline

Desktop values currently relied upon:

- Point Cloud height: `492px`
- Camera-card height: `239px`
- Camera-header height: `42px`
- Camera-view height: `195px`
- Gap between camera cards: `14px`
- Realtime camera fit: `cover`
- Realtime camera position: `center`
- Table media size: `152px × 86px`
- Table media fit: `cover`

## Ownership target

| Concern | Target owner |
| --- | --- |
| Primitive, semantic, and shared component tokens | `web/styles/globals.css` |
| Shell, sidebar, header, navigation | `web/styles/AppShell.module.css` |
| Realtime grid, camera cards, vehicle facts | `web/styles/OperationsDashboard.module.css` |
| Point Cloud viewer and toolbar | `web/styles/PointCloudViewer.module.css` |
| Realtime detail and print layout | `web/styles/RealtimeDetail.module.css` |
| Transaction table and media cells | `web/styles/VehicleTransactionTable.module.css` |
| Overview | `web/styles/OverviewStatistics.module.css` |
| Transactions | `web/styles/TransactionsView.module.css` |
| Reports and utility views | `web/styles/WorkspaceViews.module.css` |
| Settings | `web/styles/SystemSettingsView.module.css` and `web/styles/SystemSettingsExtras.module.css` |
| Authentication | `web/styles/LoginPage.module.css` and `web/styles/LoginFormV2.module.css` |

## Baseline validation

- Jest: 8 suites passed, 34 tests passed
- Next.js production build: passed
- Static routes generated: `/`, `/404`

## Phase exit criteria

Each phase must:

1. Move the effective declarations to the owning CSS Module.
2. Remove the matching legacy declarations.
3. Avoid adding new `[class*="..."]` selectors.
4. Preserve responsive behavior.
5. Pass Jest and the production build.
