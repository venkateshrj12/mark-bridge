# MarkBridge — design

Name: **MarkBridge** (`mark-bridge`). It bridges the marks sheet and the school software.

## Intent

A teacher keeps session marks for class 10 in a Google Sheet and has to re-type them into the school's
software. This app makes that fast on her phone (and sometimes an office computer): look up a student
and see all their session marks, or open a session and see every student's mark. She can also correct
marks in the app and save them straight back to the sheet.

It is a **first iteration, needed for about two days**. If it works, it will later be rebuilt against a
dedicated sheet. The code also doubles as **frontend learning material** for the developer, so it should
be readable, idiomatic React with comments where a learner would need them.

## Goals

- Two menus: **Students** and **Sessions**, each with a search bar at the top.
- Students → search by name or admission number → student detail with all session marks.
- Sessions → search sessions → session detail with every student and their mark.
- **Edit** on both detail screens, with **Save** and **Cancel**; Save writes to the Google Sheet.
- Responsive: phone first, also comfortable on a desktop browser.
- Switching to a different sheet later = change an environment variable (plus small code edits at most).

## Non-goals

- No login / auth. Anyone with the link can view and edit (accepted risk: private link, 2-day life).
- Only the **10E** tab. Other tabs are ignored.
- No section filter (explicitly not wanted).
- No adding/removing students or sessions, no marks history, no reports, no offline mode.

## Anti-goals (failure even if it "works")

- Writing a mark into the wrong student's row or wrong session column.
- The Google service-account key ever reaching the browser or the git repo.
- Changing anything in the sheet other than the mark cells the user edited.

## Data source (as it is today)

- Sheet ID kept in `.env` (`SHEET_ID`), tab `10E`, native Google Sheet.
- Row 1 headers: `SL, Admin No, Student Name, Orientation, Sec, Session 1 … Session 13` (columns A–R).
- 222 student rows. Marks are numbers, decimals occur (e.g. `6.5`), blanks mean "not marked".
- 3 admission numbers appear twice (same student in two sections, different marks each time).
- Session columns are found by reading the header row (anything after `Sec`), not hard-coded, so a
  14th session column just appears.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Google Apps Script web app as backend + static page | No Google Cloud setup, but the user has hit payment prompts with Apps Script before | Rejected by user |
| **B** | **Serverless API route + Google service account, React frontend** | Needs a Google Cloud project, Sheets API enabled and a key; fast and standard | **Chosen by user** |
| C | Read-only from the public CSV export | Simplest, but no editing | Rejected (editing wanted) |

## How it is built (decided)

- **Frontend: React** (user's choice, for learning).
- **Backend: service account** with the Sheets API (user's choice). The user enables the Sheets API,
  creates the service account, shares the sheet with its email as Editor.
- **Account:** the sheet and the Google Cloud project are on a **personal Gmail** account (no Workspace
  sharing or key-creation restrictions). Project created and Sheets API enabled by the user.

### My calls (correct any of these)

- **Host: Netlify** (changed from Vercel on 2026-12-05 at the user's request; see `netlify.toml`). Originally: **Vercel.** A Vite React app plus Node functions in `/api` deploys with zero config. Netlify works
  similarly; Cloudflare Pages was not picked because Google's Node client does not run on Workers.
- **Language: JavaScript** (not TypeScript) to keep the learning focus on React itself.
- **Vite + React + React Router**, plain CSS (one stylesheet, mobile-first). No UI library, so every
  piece of UI is visible and learnable. Router gives real URLs, so the phone's back button works.
- **Google client:** `@googleapis/sheets` (small, official) with `google-auth-library` JWT auth.
- **Key handling:** the key JSON is **never pasted into chat**. Locally it lives in a gitignored file;
  on Vercel it's stored as an environment variable. Env vars:
  `GOOGLE_SERVICE_ACCOUNT_JSON` (whole JSON), `SHEET_ID`, `SHEET_TAB` (default `10E`).
- **Duplicates:** each sheet row is its own entry (keyed by row number), showing its section, so
  duplicates appear twice and are edited independently.
- **Light tests** with Vitest for the pure logic (sheet rows → app data, search matching, building the
  cell updates). No UI tests — it's a 2-day tool.

### API

- `GET /api/marks` → `{ sessions: ["Session 1", …], students: [{ row, sl, adminNo, name, orientation, sec, marks: { "Session 1": 18 | null, … } }] }`
- `POST /api/marks` with `{ updates: [{ row, adminNo, session, value }] }`, `value` a number or `null` (clear).
  - The server re-reads the header row to find each session's column, and re-reads `Admin No` at each
    target row; if it no longer matches (sheet was sorted/edited), that update is refused with an error
    instead of writing to the wrong student.
  - Only the edited cells are written (one batch update). Returns the fresh data.
- Errors return a readable message the UI shows as a banner.

### Screens

```
┌─────────────────────────────┐      ┌─────────────────────────────┐
│ MarkBridge                  │      │ ← Students                  │
│ [ Students ] [ Sessions ]   │      │ CHETAN KUMAR          [Edit] │
│ 🔍 Search name or admin no  │      │ TST1003 · Sec E · Techno    │
│─────────────────────────────│      │─────────────────────────────│
│ AARAV MEHTA     TST1001    E│      │ Session 1               22  │
│ AARAV MEHTA     TST1001    G│      │ Session 2               13  │
│ BHAVANA RAO     TST1002    E│      │ Session 3                –  │
│ …                           │      │ …                           │
└─────────────────────────────┘      └─────────────────────────────┘
Sessions list: "Session 3 · 41/222 marked"   Session detail: SL · Name · Admin No · Sec · Mark,
                                              with its own search bar to jump to a student.
```

- Student detail: header (name, admin no, section, orientation), then one row per session.
- Session detail: all students in sheet order, with a search bar to filter to a student (222 rows
  on a phone needs it). Blank marks shown as `–`.
- **Edit mode:** marks become number inputs (`inputmode="decimal"`); Save sends only changed cells;
  Cancel discards. Validation: empty or a number ≥ 0. Save button disabled while saving; on success
  the screen leaves edit mode with fresh data; on failure edits are kept and an error is shown.
- Data loads once on open; a small **Refresh** button re-fetches. Loading and error states shown.
- Search is case-insensitive, matches anywhere in the name or admission number.

### More calls (from the review pass)

- **Who writes the code:** an agent writes it (the user asked "write the code"); the developer learns
  by reading it, so teaching happens through comments and the README, not tutorial-sized steps.
- **Build order:** read-only lookup first (it already covers the re-typing need), then editing, so a
  usable version exists early.
- **Test writes on a copy:** editing is developed against a copy of the sheet (File → Make a copy,
  shared with the service account); `SHEET_ID` is switched to the real sheet only at deploy.
- **Row guard checks Admin No and Student Name** at the target row (not Admin No alone), because
  duplicate admission numbers exist.
- **Sheets API options:** read with `UNFORMATTED_VALUE` (numbers stay numbers); write with `RAW`
  (numbers written as numbers, blanks clear the cell, no formula interpretation).
- **`noindex`** meta tag so search engines don't list the page.
- **Clean-up after use (README):** delete the service-account key, unshare the sheet, remove the
  Vercel project or env var.

## Left to the builder

- Folder structure, component split, exact styling and colours.
- Local dev setup (`vercel dev` or Vite proxy), README with setup + deploy steps for a learner.
- Concurrent edits from two devices: last write wins (acceptable for one user).
