# MarkBridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first React app that reads the `10E` tab of a Google Sheet, lets the user browse marks by student or by session, and edit/save marks back to the sheet.

**Architecture:** Vite + React SPA (React Router) served by Vercel. One Vercel Node function `api/marks.js` (GET read, POST write) talks to the Sheets API with a service account. All sheet-shape logic lives in a pure module (`server/marks.js`) so it is unit-tested without Google. In local dev, a small Vite plugin mounts the same handler, and `USE_FAKE_SHEET=true` swaps Google for an in-memory fake so the UI runs before credentials exist.

**Tech Stack:** Node 26, Vite 8, React 19, react-router 8, @googleapis/sheets 18, Vitest 5, @testing-library/react 16 + jsdom (hook test only). Plain JavaScript, plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-04-markbridge-design.md`

## Global Constraints

- App name **MarkBridge**, package name `mark-bridge`.
- JavaScript only (no TypeScript). No UI library. One stylesheet `src/styles.css`, mobile-first.
- Code is learning material: short comments explaining *why* at each React concept's first use (state, effect, context, router, custom hook).
- Env vars: `GOOGLE_SERVICE_ACCOUNT_JSON` (whole key JSON on one line), `SHEET_ID`, `SHEET_TAB` (default `10E`), `USE_FAKE_SHEET` (`true` = in-memory fake, dev only).
- `.env`, `service-account*.json` are gitignored. The key never reaches the browser (no `VITE_` prefix on any secret).
- Read with `valueRenderOption: 'UNFORMATTED_VALUE'`; write with `valueInputOption: 'RAW'`; only edited cells are written, in one `values.batchUpdate`.
- Sheet layout: row 1 headers `SL, Admin No, Student Name, Orientation, Sec, Session 1 … Session 13` (A–R). Session columns = every header after `Sec`.
- Each sheet row is its own student entry (key = sheet row number). Duplicate admission numbers are expected.
- Mark input: empty (= clear) or a number ≥ 0, decimals allowed (`6.5`).
- `<meta name="robots" content="noindex">` in `index.html`.
- Test fixtures use made-up names, never real student data.
- Git: local `user.email` is `venkateshrj12@gmail.com` (already set). Commit per task; no push until the user gives the remote.

## Review Focus

1. **Sheet sorted/edited between load and save** → the target row's Admin No + Name no longer match → that save is refused with a clear message, nothing written. (Task 2 test `refuses update when row identity changed`, Task 3 test `POST returns 409 and writes nothing`.)
2. **Messy mark input** (`" 7 "`, `"6.5"`, `"abc"`, `"-1"`, `""`) → trimmed number / clear / inline error that blocks Save. (Task 4 tests on `parseMarkInput`.)
3. **Sheets API drops trailing empty cells**, so rows are shorter than the header → missing cells read as `null`, not crash. Blank rows (no name) skipped. (Task 2 test `pads short rows and skips blank rows`.)
4. **Save fails** (network down, 409, 500) → stays in edit mode, drafts kept, error banner shown. (Task 6 hook test `keeps drafts and exposes error when save fails`.)
5. **Missing/invalid credentials on deploy** → GET returns 500 with `GOOGLE_SERVICE_ACCOUNT_JSON is not set` (or `is not valid JSON`), shown in the UI banner instead of a blank screen. (Task 3 test `reports missing credentials`.)

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/App.jsx` (placeholder heading), `src/styles.css`, `vercel.json`, `.gitignore`, `.env`, `.env.example`, `CLAUDE.md`

**Interfaces:**
- Produces: `npm run dev | build | preview | test`; `vite.config.js` exports a config that includes plugin `apiDevServer()` (wired to the handler in Task 3; until then it is a no-op guarded by file existence).

- [ ] **Step 1:** `package.json` with `"type": "module"`, scripts `dev: vite`, `build: vite build`, `preview: vite preview`, `test: vitest run`. Deps: `react@^19.3.1`, `react-dom@^19.3.1`, `react-router@^8.5.3`, `@googleapis/sheets@^18.1.3`. Dev deps: `vite@^8.4.1`, `@vitejs/plugin-react@^6.3.1`, `vitest@^5.1.2`, `@testing-library/react@^16.3.3`, `jsdom@^31.0.1`. Run `npm install`.
- [ ] **Step 2:** `vite.config.js`: `loadEnv(mode, process.cwd(), '')` copied into `process.env` (so server code sees `.env`); React plugin; `apiDevServer()` plugin that, in `configureServer`, handles `/api/marks` by `server.ssrLoadModule('/api/marks.js')`, parsing a JSON body for POST and adapting `res.status(code).json(obj)` onto Node's `res`. Vitest config `test.environment: 'node'` (hook test opts into jsdom via a file comment).
- [ ] **Step 3:** `index.html` with title `MarkBridge`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, robots `noindex`. `vercel.json` rewrite `{ "source": "/((?!api/).*)", "destination": "/index.html" }` so router URLs survive refresh.
- [ ] **Step 4:** `.gitignore`: `node_modules`, `dist`, `.env`, `.env.*` except `.env.example`, `service-account*.json`, `.vercel`. `.env.example` and `.env` with the four vars; `.env` has `SHEET_ID=<the sheet's ID>`, `SHEET_TAB=10E`, `USE_FAKE_SHEET=true`, `GOOGLE_SERVICE_ACCOUNT_JSON=` (empty, user fills).
- [ ] **Step 5:** `CLAUDE.md`: what the app is, commands, folder map, env vars, the rules from Global Constraints (no secrets client-side, fake names in fixtures, learning-material comments, RAW writes + row guard).
- [ ] **Step 6:** Verify `npm run build` succeeds and `git status` does not list `.env`.
- [ ] **Step 7:** Commit `chore: scaffold MarkBridge (Vite + React + Vercel)`.

### Task 2: Sheet logic (pure)

**Files:**
- Create: `server/marks.js`, `server/fakeSheet.js`
- Test: `server/marks.test.js`

**Interfaces:**
- Produces:
  - `columnLetter(index: number) -> string` (0 → `A`, 17 → `R`, 26 → `AA`)
  - `parseRows(values: any[][]) -> { sessions: string[], students: Student[] }` where `Student = { row, sl, adminNo, name, orientation, sec, marks: { [session]: number|null } }`, `row` = 1-based sheet row.
  - `planUpdates(values, tab, updates: {row, adminNo, name, session, value}[]) -> { data: {range, values: [[v]]}[], errors: string[] }`; `range` like `'10E'!F4`; `value` `null` → `''`.
  - `fakeSheet.js`: `createFakeSheet() -> { readValues(): Promise<any[][]>, writeCells(data): Promise<void> }` with ~8 made-up students, 13 sessions, a duplicate admin no, a short row.

- [ ] **Step 1: Write failing tests** in `server/marks.test.js`:
  - `columnLetter`: `0→'A'`, `5→'F'`, `17→'R'`, `26→'AA'`.
  - `parses header into sessions and rows into students`: header with `Session 1`, `Session 2`; row `[1,'X1','ANA','Techno','E',18,6.5]` → `{row:2, adminNo:'X1', name:'ANA', sec:'E', marks:{'Session 1':18,'Session 2':6.5}}`.
  - `pads short rows and skips blank rows`: row `[2,'X2','BEN','Techno','G']` → both marks `null`; `['', '', '']` row skipped; row numbers stay true to the sheet (a skipped row 3 means next student is `row: 4`).
  - `plans a cell write by session header`: update `{row:2, adminNo:'X1', name:'ANA', session:'Session 2', value:7}` → `data: [{range:"'10E'!G2", values:[[7]]}]`, `errors: []`.
  - `null value clears the cell` → `values:[['']]`.
  - `refuses update when row identity changed`: adminNo or name mismatch at that row → no `data` entry, one error naming the student.
  - `refuses unknown session and out-of-range row` → errors, no data.
- [ ] **Step 2:** Run `npx vitest run server/marks.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement the three functions in `server/marks.js` and `createFakeSheet` in `server/fakeSheet.js` (fake applies writes to its in-memory array so reads reflect saves). Header lookup is by exact trimmed header text; any update with an error is skipped but valid ones in the same batch still plan.

  Decision: **if any update has an error, the handler writes nothing** (Task 3) so a batch never half-applies; `planUpdates` just reports.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: parse 10E rows and plan safe cell writes`.

### Task 3: API route + Google client

**Files:**
- Create: `server/sheet.js`, `server/handler.js`, `api/marks.js`
- Test: `server/handler.test.js`

**Interfaces:**
- Consumes: `parseRows`, `planUpdates` (Task 2), `createFakeSheet` (Task 2).
- Produces:
  - `server/sheet.js`: `getCredentials(env) -> object` (throws `Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set')` / `'... is not valid JSON'`); `createGoogleSheet(env) -> { readValues, writeCells }` using `@googleapis/sheets` `sheets({version:'v4', auth})` with `new auth.GoogleAuth({ credentials, scopes:['https://www.googleapis.com/auth/spreadsheets'] })`; reads range `'<tab>'!A1:ZZ`.
  - `server/handler.js`: `createHandler(getSheet: () => {readValues, writeCells}) -> async (req, res)`.
    - `GET` → `200 parseRows(values)`.
    - `POST {updates}` → re-read values, `planUpdates`; any error → `409 { error: errors.join('; ') }`, no write; else `writeCells(data)`, re-read, `200 parseRows(...)`.
    - Other methods → `405`. Thrown errors → `500 { error: message }`.
  - `api/marks.js`: `export default createHandler(() => env.USE_FAKE_SHEET === 'true' ? fake singleton : createGoogleSheet(process.env))`.

- [ ] **Step 1: Write failing tests** in `server/handler.test.js` with a tiny fake `res` (`status()`/`json()` recording) and `createFakeSheet()`:
  - `GET returns sessions and students`.
  - `POST writes edited cell and returns fresh data` (value visible in response).
  - `POST returns 409 and writes nothing` when one of two updates has a mismatched name (spy on `writeCells`: not called).
  - `reports missing credentials`: handler built with `() => createGoogleSheet({})` → `500`, `error` contains `GOOGLE_SERVICE_ACCOUNT_JSON is not set`.
  - `rejects PUT with 405`.
- [ ] **Step 2:** Run `npx vitest run server/handler.test.js` → FAIL.
- [ ] **Step 3:** Implement `server/sheet.js`, `server/handler.js`, `api/marks.js`; wire `apiDevServer()` in `vite.config.js` to it.
- [ ] **Step 4:** Run `npm test` → PASS. Run `npm run dev`, `curl localhost:5173/api/marks` → JSON from the fake sheet.
- [ ] **Step 5:** Commit `feat: marks API on Vercel function with service-account auth`.

### Task 4: Frontend data layer

**Files:**
- Create: `src/lib/search.js`, `src/lib/markInput.js`, `src/api.js`, `src/DataContext.jsx`
- Test: `src/lib/search.test.js`, `src/lib/markInput.test.js`

**Interfaces:**
- Produces:
  - `matchesStudent(student, query) -> boolean` — case-insensitive substring on `name` or `adminNo`; empty/whitespace query matches all.
  - `matchesSession(sessionName, query) -> boolean` — case-insensitive substring; query `"3"` matches `Session 3` and `Session 13`.
  - `parseMarkInput(text) -> { ok: true, value: number|null } | { ok: false, error: string }`.
  - `formatMark(value) -> string` (`null` → `'–'`).
  - `fetchMarks() -> Promise<Data>`, `saveMarks(updates) -> Promise<Data>`; non-2xx throws `Error(body.error || 'Request failed (<status>)')`.
  - `<DataProvider>` + `useData() -> { data, loading, error, refresh(), save(updates) }`; `save` replaces `data` with the response.

- [ ] **Step 1: Write failing tests:**
  - search: `'ana'` matches `ANA K`; `'x1'` matches adminNo `X1`; `'  '` matches all; `'3'` matches `Session 3` and `Session 13`, not `Session 2`.
  - markInput: `''`→`{ok:true,value:null}`; `' 7 '`→`7`; `'6.5'`→`6.5`; `'0'`→`0`; `'abc'`→`ok:false`; `'-1'`→`ok:false`; `formatMark(null)`→`'–'`, `formatMark(6.5)`→`'6.5'`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the four files.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: client data layer, search and mark parsing`.

### Task 5: Read-only screens

**Files:**
- Create: `src/components/SearchBar.jsx`, `src/components/StatusBanner.jsx`, `src/pages/StudentList.jsx`, `src/pages/StudentDetail.jsx`, `src/pages/SessionList.jsx`, `src/pages/SessionDetail.jsx`
- Modify: `src/App.jsx`, `src/main.jsx`, `src/styles.css`

**Interfaces:**
- Consumes: `useData`, `matchesStudent`, `matchesSession`, `formatMark`.
- Routes: `/` → redirect `/students`; `/students`; `/students/:row`; `/sessions`; `/sessions/:n` (`n` = 1-based index into `data.sessions`). Unknown row/n → "Not found" with a link back.

- [ ] **Step 1:** `App.jsx`: header "MarkBridge", two `NavLink` tabs (Students / Sessions), Refresh button, `StatusBanner` for `loading`/`error`, routes above. `main.jsx` wraps in `BrowserRouter` + `DataProvider`.
- [ ] **Step 2:** List pages: `SearchBar` at top (autofocus off on mobile, `type="search"`), filtered list. Student row shows name, admin no, `Sec X`. Session row shows `Session N · <marked>/<total> marked`. Search text kept in the URL as `?q=` so back-navigation restores it.
- [ ] **Step 3:** `StudentDetail`: name, `adminNo · Sec · orientation`, then Session/Mark rows. `SessionDetail`: its own `SearchBar` (filters by name/admin no), rows `SL · Name · Admin No · Sec · Mark`, sheet order.
- [ ] **Step 4:** `styles.css`: mobile-first single column, sticky header + search, rows ≥ 44px tall, large readable marks, table → two-column layout above 720px width.
- [ ] **Step 5:** Verify: `npm run build` passes; `npm run dev` with `USE_FAKE_SHEET=true`, open in the gstack browser at 375×812 and 1280×720: search both menus, open a student, open a session, back button returns to the filtered list.
- [ ] **Step 6:** Commit `feat: student and session screens with search`.

### Task 6: Edit mode

**Files:**
- Create: `src/hooks/useMarkEditor.js`, `src/components/EditBar.jsx`, `src/components/MarkCell.jsx`
- Modify: `src/pages/StudentDetail.jsx`, `src/pages/SessionDetail.jsx`, `src/styles.css`
- Test: `src/hooks/useMarkEditor.test.jsx` (`// @vitest-environment jsdom`)

**Interfaces:**
- Consumes: `parseMarkInput`, `formatMark`, `useData().save`.
- Produces: `useMarkEditor(entries, save)` where `entries = { key, row, adminNo, name, session, value }[]` →
  `{ editing, drafts: {[key]: string}, errors: {[key]: string}, saving, saveError, start(), cancel(), setDraft(key, text), submit() }`.
  - `start()` fills drafts from current values (`null` → `''`).
  - `submit()`: if any draft invalid → sets `errors`, does not call `save`. Else sends only entries whose parsed value differs from `value`; none changed → just leave edit mode. Success → leave edit mode. Failure → stay editing, keep drafts, `saveError = err.message`.

- [ ] **Step 1: Write failing tests** with `renderHook` + a mock `save`:
  - `sends only changed cells`: two entries, change one → `save` called with exactly that one `{row, adminNo, name, session, value}`.
  - `blocks save on invalid input`: draft `'abc'` → `save` not called, `errors[key]` set.
  - `clearing a mark sends null`.
  - `cancel discards drafts`.
  - `keeps drafts and exposes error when save fails`: `save` rejects `Error('boom')` → `editing` true, draft intact, `saveError === 'boom'`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement hook, `EditBar` (Edit ↔ Save/Cancel, Save disabled while `saving`), `MarkCell` (text or `<input inputMode="decimal">` with inline error). Wire into both detail pages: StudentDetail entries = one per session for that row; SessionDetail entries = one per **visible** student for that session (search filter does not drop pending drafts: drafts keyed by `row`, kept across filter changes).
- [ ] **Step 4:** Run `npm test` → PASS. Manual check with fake sheet in the browser: edit a mark on each screen, save, value shows on the other screen; type `abc` → blocked; cancel → reverted.
- [ ] **Step 5:** Commit `feat: edit and save marks from both detail screens`.

### Task 7: README and final verification

**Files:**
- Create: `README.md`

- [ ] **Step 1:** README for a learner: what it is; how the code is organised (frontend → `/api/marks` → Sheets); local run with fake sheet; Google setup (service account, key JSON, share sheet as Editor with the `client_email`, one-liner to put the JSON on one line: `node -e "console.log(JSON.stringify(require('./service-account.json')))"`); test writes on a sheet copy first; deploy to Vercel (import repo, set env vars, `USE_FAKE_SHEET` unset); switching sheets = change `SHEET_ID`; clean-up after use (delete key, unshare sheet, remove project).
- [ ] **Step 2:** Verify: `npm test` all pass, `npm run build` passes, `git status` clean except intended files, `.env` not tracked (`git ls-files | grep -c '^.env$'` → `0`).
- [ ] **Step 3:** Commit `docs: README with setup, deploy and clean-up`.
