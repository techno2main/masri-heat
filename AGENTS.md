# AGENTS.md

## Project rules

- All demo state lives in `src/lib/store.tsx` (React context persisted to localStorage) — the app is a front-end demo until the PHP API exists; swap data access there.
- UI text goes through `t()` with keys in `src/i18n/en.ts` (fr.ts must mirror every key) — keeps EN/FR complete.
- `AppShell` gates every page except /login and /join behind a demo account — the community is private.
- Shared MASRI UI pieces live in `src/components/mh/` — keeps route files thin.
