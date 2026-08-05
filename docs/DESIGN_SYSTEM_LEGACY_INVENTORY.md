# Design-system legacy CSS inventory

Phase 6 is intentionally handled as a controlled cleanup. The application has three visual contexts that must not be flattened into one palette:

- workspace surfaces use the Realtime reference tokens;
- shell/navigation keeps a high-contrast chrome;
- authentication and point-cloud media keep their dark/technical context.

## Current inventory

| Area | Current state | Cleanup rule |
| --- | --- | --- |
| `globals.css` compatibility aliases | Remaining consumers are now limited to the modules still listed below | Keep aliases until each consumer is migrated; aliases already resolve to canonical `--ds-*` values. |
| Workspace/report modules | Old selectors remain in earlier blocks, with canonical contract blocks later in the file | Remove a selector only after `rg` confirms no component consumer and visual checks cover the page. |
| Shell/auth styles | Raw values are contextual (white shell, dark login, technical media) | Do not replace with workspace semantic colors. Map to shell/auth/tech tokens instead. |
| Realtime/detail styles | Duplicate overrides were consolidated during Phase 3–5 | Treat these files as protected reference surfaces while migrating remaining modules. |

## Safe removals completed in this pass

- Report and measurement KPI consumers no longer use page-level `metricGood`, `metricWarning`, `metricDanger`, or `secondaryButton` classes; new KPI/action styling is owned by `DesignSystem.module.css`.
- Settings, detail dialog, and point-cloud camera actions now use shared primitive components, so their old action markup is no longer a migration target.
- `SystemSettingsExtras`, `OverviewConfig`, `OverviewVehicle`, `SystemSettingsView`, `TransactionsView`, and `AppShell` now reference canonical `--ds-*` tokens directly.

## Remaining work

1. Replace legacy aliases in `WorkspaceViews` one module at a time.
2. Delete duplicate selectors only after the consumer and responsive checks pass.
3. Run the responsive matrix and production build after each cleanup batch.

No new page-level raw color or spacing token should be introduced while this inventory is open.
