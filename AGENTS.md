# AGENTS.md

## Project rules

- All demo state lives in `src/lib/store.tsx` (React context persisted to localStorage) — the app is a front-end demo until the PHP API exists; swap data access there.
- UI text goes through `t()` with keys in `src/i18n/en.ts` (fr.ts must mirror every key) — keeps EN/FR complete.
- `AppShell` gates every page except /login and /join behind a demo account — the community is private.
- Shared MASRI UI pieces live in `src/components/mh/` — keeps route files thin.

## Dev server

- The dev server (`npm run dev`, port 5188, `strictPort`) must not run in a VS Code
  integrated terminal: agent commands reuse that terminal pool and kill it.
- Sanctioned way to (re)start it: `npm run dev:bg` → `scripts/dev-background.ps1`,
  which detaches the process (COM `WScript.Shell`) and logs to `.dev-server.log`.
- Never kill node/vite processes to "free" port 5188 and never start a second
  server. Check first: `Get-NetTCPConnection -LocalPort 5188 -State Listen` — if it
  listens, the user's server is up; read `.dev-server.log` for output.
