# JEE Analytics

A Next.js workspace for JEE Main mock tests. Log answer counts, review scores against targets, compare mock history, and use rule-based study suggestions to plan your next session.

## Run locally

Use Node.js 22.16 or newer. Node provides the SQLite driver.

```sh
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). For a production build, run `npm run build` followed by `npm start`. Run the regression tests with `npm test`.

The local server opens `data/jee_analytics.db` by default. Set `JEE_DB_PATH` to use another SQLite file. Both server scripts bind to loopback.

## Publish and deploy

1. Review the changes and push them to GitHub. The ignore rules keep local databases, exports, and environment files out of the repository. GitHub Actions runs the tests and checks the hosted production build on pushes and pull requests.
2. In [Vercel](https://vercel.com/new/import), import the GitHub repository and use the repository root and **Next.js** framework preset. The checked-in `vercel.json` selects the install and build commands. Guest mode works without a database service or secrets. Account sync uses Google sign-in and Postgres.
3. Open the deployment and save a mock. Reload the page to check that it remains in History.

On Vercel, guest mocks stay in IndexedDB for the current browser and site address. In account mode, saved mocks and saved default targets are read from Postgres after sign-in, including on a second device. Drafts and appearance preferences stay in the browser. The hosted build never opens your local SQLite file.

To preview the hosted build locally on macOS or Linux:

```sh
JEE_BROWSER_STORAGE=1 npm run build
npm start
```

Use a regular `npm run build` to switch the production build back to local SQLite. Local and hosted modes share the interface, scoring rules, and CSV schema.

## Enable sign-in and cross-device sync

1. Connect [Neon Postgres](https://vercel.com/marketplace/neon/neon) to the JEE Analytics project in Vercel and enable it for **Production**. The app uses the integration’s server-only `DATABASE_URL`. It creates its account tables on the first authenticated request.
2. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), create a Web application OAuth client with the callback `https://jee-analytics.vercel.app/api/auth/callback/google`. Use an External audience to let users outside your organization sign in. Update the callback if you deploy to a different domain.
3. In Vercel’s **Production** environment variables, set `AUTH_GOOGLE_ID` to the OAuth client ID, `AUTH_GOOGLE_SECRET` to the OAuth client secret, and `AUTH_SECRET` to a random secret generated with `openssl rand -base64 32`. Set `AUTH_URL` to the production origin `https://jee-analytics.vercel.app`. Enter secrets directly in Vercel.
4. Redeploy. Test by signing in with the same Google account on two devices and checking for a saved mock and default subject targets on both. Auth.js requests Google’s basic identity scopes.

When the service settings are absent, the hosted app still shows **Sign in** and explains the setup status. Guests can continue to log mocks. Once signed in, **History → Copy guest mocks** copies the signed-out history saved on that device into the account. **Copy previous profile mocks** copies any history saved by the earlier browser-only sign-in feature. These actions leave the original browser records available and skip exact duplicates.

For local testing, use a separate Google OAuth client with callback `http://localhost:3000/api/auth/callback/google`, a disposable Neon database, and `AUTH_URL=http://localhost:3000` in `.env.local`. Run `JEE_BROWSER_STORAGE=1 npm run dev` and open `http://localhost:3000`.

## Use the workspace

- **Log mock** shows scores while you type. Preview the analysis or save it to History. The new-mock draft stays in this browser across refreshes. Saving a new mock with Custom targets makes them the defaults for future mocks. Use **Save as default** to set them without saving a mock.
- **Overview** shows accuracy, attempts, the marks ledger, subject targets, and study priorities. Change what-if targets to simulate a goal. Edit the mock in History to save a new target.
- **History** charts score, accuracy, and marks lost. A rolling average appears after three mocks. Open, edit, or delete a saved record, or use the CSV controls.
- Use the **Dark mode** control in navigation to change appearance. The browser remembers the preference.

Correct answers earn 4 marks, incorrect answers lose 1, and skips earn 0. Changing an incorrect answer to a skip recovers 1 mark. Changing it to a correct answer gains 5 marks.

## CSV import and export

Export your history to make a backup or get a header template. Save your import as UTF-8, up to 4 MB for account sync or 5 MB in guest and local modes.

| Columns | Format |
| --- | --- |
| `mock_name`, `mock_date` | Title and date in `YYYY-MM-DD`. Blank titles get a date-based name. |
| `physics_correct`, `physics_incorrect`, `chemistry_correct`, `chemistry_incorrect`, `math_correct`, `math_incorrect` | Whole counts from 0 to 25. Correct plus incorrect is at most 25 per subject. At least one question must be attempted. |
| `physics_target`, `chemistry_target`, `math_target` | Optional whole marks from 0 to 100. Blank targets use 75, 75, and 50. |
| `notes` | Optional text. |

The importer validates the file as a batch and reports invalid records before writing. Exact duplicate records are skipped. Rows marked as synthetic are rejected. Older mixed exports lacked origin labels, so review those files for known sample rows before importing.

## Architecture

- `app/` contains the Next.js App Router page, theme, and Node.js route handlers for mocks and CSV.
- `components/` contains the React logger, overview, history, and interactive charts.
- `lib/` contains scoring, study rules, CSV validation, and SQLite persistence. The existing schema version and mock IDs carry over. Older SQLite databases upgrade on first access. Hosted mode uses IndexedDB and leaves the SQLite APIs disabled.
- `tests/next-port.test.mjs` covers marks, validation, trend calculations, migration, editing, and CSV transactions using temporary databases.

The previous Python sources are retained as a rollback reference and are outside the Next.js runtime. Keep databases, credentials, and CSVs containing personal results local.
