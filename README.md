# MarkBridge

Look up and edit class marks kept in a Google Sheet, from a phone.

- **Students**: search by name or admission number, then open a student to see every session's mark.
- **Sessions**: search for a session (e.g. `3`), then open it to see every student's mark.
- **Edit**: both detail screens have Edit → Save / Cancel. Save writes the changed cells straight back to the sheet.

Built with React + Vite, hosted on Netlify, and it talks to Google Sheets through a service account.

---

## How it works

```
Phone / browser                Netlify                              Google
┌───────────────┐   fetch    ┌───────────────────────────┐ Sheets API ┌──────────────┐
│ React app     │ ─────────▶ │ /api/marks                │ ─────────▶ │ Google Sheet │
│ (src/)        │ ◀───────── │ netlify/functions/marks.js│ ◀───────── │ tab "10E"    │
└───────────────┘    JSON    └───────────────────────────┘            └──────────────┘
```

The browser never sees the Google key. Only the `/api/marks` function holds it.

### Where things live

| Path | What it is | React / JS ideas to look at |
|---|---|---|
| `src/main.jsx` | Starts React, wraps the app in the router and the data provider | `createRoot`, `BrowserRouter` |
| `src/App.jsx` | Header, the two tabs, and which page shows for which URL | `Routes`, `Route`, `NavLink` |
| `src/DataContext.jsx` | Loads marks once and shares them with every page | `createContext`, `useState`, `useEffect`, `useCallback`, custom hook `useData` |
| `src/pages/*` | The four screens (lists and details) | `useParams`, derived data, lists with `key` |
| `src/components/SearchBar.jsx` | Search box whose text lives in the URL (`?q=`) | controlled inputs, `useSearchParams` |
| `src/hooks/useMarkEditor.js` | Edit / Save / Cancel logic shared by both detail pages | custom hooks, immutable state updates, async + error handling |
| `src/components/MarkCell.jsx` | A mark, or an input box while editing | conditional rendering |
| `src/lib/*` | Plain functions: search matching, mark parsing | pure functions (easy to test) |
| `src/api.js` | The only place the browser calls the server | `fetch` |
| `netlify/functions/marks.js` | The Netlify serverless function (a few lines around the handler) | web `Request` / `Response` |
| `netlify.toml` | Build command, `/api/marks` → function, and "every other URL loads the app" | |
| `server/handler.js` | The API itself: `{ method, body }` → `{ status, body }`, no platform code | |
| `server/api.js` | Chooses the fake sheet or the real Google sheet from env vars | |
| `server/marks.js` | Understands the sheet layout; plans safe writes | pure functions |
| `server/sheet.js` | Google Sheets client (read / write) | |
| `server/fakeSheet.js` | Made-up data so the app runs without Google | |

### Safety rules in the code

- Only the cells you changed are written.
- Before writing, the server reads the sheet again and checks that each target row still holds the same
  **admission number, name and section**. If someone sorted or edited the sheet in the meantime, **nothing** is saved
  and the app tells you why. Your typed changes stay on screen.
- The same student can appear twice (two sections). Each sheet row is treated as its own entry.

---

## Run it on your computer

Needs Node 20 or newer.

```bash
npm install
cp .env.example .env      # then edit .env (see below)
npm run dev               # open the URL it prints, e.g. http://localhost:5173
npm test                  # unit tests
```

With `USE_FAKE_SHEET=true` in `.env`, the app uses made-up students and needs no Google setup.
Saves go to memory and reset when you restart `npm run dev`.

---

## Connect a real Google Sheet

1. **Google Cloud project**: create one, then enable the **Google Sheets API** (APIs & Services → Library).
2. **Service account**: IAM & Admin → Service Accounts → Create. No roles are needed.
3. **Key**: open the service account → Keys → Add key → JSON. A `.json` file downloads.
   - If you see *"Service account key creation is disabled"*: go to IAM & Admin → Organization Policies and turn
     enforcement **off** for **both** `iam.disableServiceAccountKeyCreation` and
     `iam.managed.disableServiceAccountKeyCreation`, then wait a few minutes.
4. **Share the sheet** with the service account's email (`client_email` in the JSON, ends in
   `iam.gserviceaccount.com`) as an **Editor**.
5. **Put the key in `.env` on one line.** Keep the file out of git (`mark-bridge-*.json` and
   `service-account*.json` are already ignored):

   ```bash
   node -e "console.log(JSON.stringify(require('./service-account.json')))"
   ```

   Paste the output after `GOOGLE_SERVICE_ACCOUNT_JSON=`.
6. Set `SHEET_ID` (the long ID in the sheet URL: `docs.google.com/spreadsheets/d/<SHEET_ID>/edit`),
   set `SHEET_TAB`, and set `USE_FAKE_SHEET=false`.

**Try saving on a copy first.** Duplicate the tab (right-click the `10E` tab → Duplicate), set
`SHEET_TAB=Copy of 10E`, and test there. Switch to `SHEET_TAB=10E` when you're happy.

**Use a different sheet later:** change `SHEET_ID` (and `SHEET_TAB` if the tab name differs), then share the
new sheet with the same service-account email. The new tab needs the same columns:
`SL, Admin No, Student Name, Orientation, Sec, Session 1, Session 2, …`. Any extra `Session N`
column shows up automatically.

---

## Deploy to Netlify

1. Push this repo to GitHub.
2. On app.netlify.com: **Add new project → Import an existing project → GitHub**, pick the repo.
   The build settings come from `netlify.toml` (`npm run build`, publish `dist`), so keep the defaults.
3. **Project configuration → Environment variables**: add (scope: all, or at least Functions)
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: the one-line JSON
   - `SHEET_ID`
   - `SHEET_TAB`: `10E` (or `Copy of 10E` while testing)
   - Leave `USE_FAKE_SHEET` unset.
4. **Deploys → Trigger deploy → Deploy project**, then open the URL on the phone.
   Tip: "Add to Home Screen" makes it feel like an app.

Changing an environment variable needs a **new deploy** (Deploys → Trigger deploy) to take effect.
Netlify functions allow about 4 KB of environment variables in total; the key JSON is about 2.4 KB, so it fits.

There's no login: anyone with the link can view and edit marks. Share the link privately.

---

## Clean up when you're done

1. Google Cloud → the service account → **Keys** → delete the key. The leaked-key risk goes away with it.
2. In the sheet, **Share** → remove the service-account email.
3. Netlify → the project → Project configuration → **Delete project** (or at least remove the env vars).
4. Delete the local key file and `.env`.
