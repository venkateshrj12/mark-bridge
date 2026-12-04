# MarkBridge

Phone-first web app to look up and edit class marks kept in a Google Sheet (tab `10E`),
so a teacher can quickly re-type them into the school software. Short-lived tool, and
also frontend learning material: keep code readable and comment the "why" of React concepts.

Design: `docs/superpowers/specs/2026-12-04-markbridge-design.md`
Plan: `docs/superpowers/plans/2026-12-05-markbridge.md`

## Commands

- `npm run dev` — app + `/api/marks` locally (Vite plugin mounts the same handler)
- `npm test` — Vitest
- `npm run build` — production build to `dist/`

## Layout

- `src/` — React app (pages, components, hooks, lib)
- `worker/index.js` — Cloudflare Worker for `/api/marks`; `wrangler.jsonc` routes `/api/*` to it and serves `dist/`
  for everything else (SPA fallback)
- `server/` — host-neutral API: `handler.js` ({method, body} → {status, body}), `api.js` (picks
  fake or Google sheet from env), `marks.js` (pure parse/plan, unit-tested), `sheet.js` (Google Sheets over plain fetch + Web Crypto; no Node-only libraries, it runs on Cloudflare),
  `fakeSheet.js` (made-up data)

## Env vars (`.env`, never committed; template in `.env.example`)

- `GOOGLE_SERVICE_ACCOUNT_JSON` — whole key JSON on one line
- `SHEET_ID` — change this to point at another spreadsheet
- `SHEET_TAB` — tab name (`Copy of 10E` for testing, `10E` for real)
- `USE_FAKE_SHEET=true` — in-memory fake sheet, no Google needed

## Rules

- Secrets stay server-side: never add a `VITE_` prefix to them, never commit `.env` or key files
  (`mark-bridge-*.json`, `service-account*.json` are gitignored).
- Writes: only edited cells, one `values.batchUpdate`, `valueInputOption: 'RAW'`. Before writing,
  re-read the sheet and check Admin No + Student Name at the target row; if any update fails the
  check, write nothing.
- Each sheet row is its own student (duplicate admission numbers exist).
- Test fixtures use made-up names only.
- JavaScript, plain CSS, no UI library.
