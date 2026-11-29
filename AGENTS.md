# AGENTS.md

## Project rules

- All demo state lives in `src/lib/store.tsx` (React context persisted to localStorage) — the app is a front-end demo until the PHP API exists; swap data access there.
- UI text goes through `t()` with keys in `src/i18n/en.ts` (fr.ts must mirror every key) — keeps EN/FR complete.
- `AppShell` gates every page except /login and /join behind a demo account — the community is private.
- Shared MASRI UI pieces live in `src/components/mh/` — keeps route files thin.

## Git flow

- Commits are **atomic**: one logical change per commit (code, docs and assets
  never ride along together). Stage explicit paths — no `git add -A`.
- Commit messages are written in **French with accents, never in English**, as
  `type(scope): short imperative summary` (`feat`, `fix`, `docs`, `chore`,
  `style`, `refactor`, `test`). The optional body uses `-` bullets and explains
  *why* the change is needed, not a line-by-line diff.
- The versioned hook `.githooks/commit-msg` rejects any message outside that
  convention. Enable it once per clone: `git config core.hooksPath .githooks`.
  Check a message by hand with `npm run lint:commit -- --message "…"`.
- Work stays on the branch it belongs to (`codex/bo` for the back-office, `dev`
  for integration, `main` for production) and is pushed to its own upstream:
  `git push origin <branch>`. Never force-push `dev` or `main`.

## Dev server

- The dev server (`npm run dev`, port 5188, `strictPort`) must not run in a VS Code
  integrated terminal: agent commands reuse that terminal pool and kill it.
- Sanctioned way to (re)start it: `npm run dev:bg` → `scripts/dev-background.ps1`,
  which detaches the process (COM `WScript.Shell`) and logs to `.dev-server.log`.
- Never kill node/vite processes to "free" port 5188 and never start a second
  server. Check first: `Get-NetTCPConnection -LocalPort 5188 -State Listen` — if it
  listens, the user's server is up; read `.dev-server.log` for output.
