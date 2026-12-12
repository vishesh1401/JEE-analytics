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
2. In [Vercel](https://vercel.com/new/import), import the GitHub repository and use the repository root and **Next.js** framework preset. The checked-in `vercel.json` selects the install and build commands. Guest mode works without a database service or secrets. Google sign-in uses the environment variables below.
3. Open the deployment and save a mock. Reload the page to check that it remains in History.

The Vercel build stores saved mocks in IndexedDB for the current browser and site address. Records are separate across browser profiles, devices, and deployment addresses. Clearing site data removes the hosted history. Use **Export CSV** to back up your results or move them between browsers and your local workspace. The hosted build starts with an empty history and accesses neither your SQLite file nor anyone else's browser data.

To preview the hosted build locally on macOS or Linux:

```sh
JEE_BROWSER_STORAGE=1 npm run build
npm start
```

Use a regular `npm run build` to switch the production build back to local SQLite. Local and hosted modes share the interface, scoring rules, and CSV schema.

## Enable Google sign-in

Sign-in is optional. Signed-in profiles keep separate mock history, drafts, and target defaults in this browser. Guest history remains available after signing out. To move existing guest mocks to a signed-in profile, export the guest CSV, sign in, and import the CSV. Signed-in history is stored in this browser and does not sync across devices.

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), create a Web application OAuth client and add the callback URL `https://jee-analytics.vercel.app/api/auth/callback/google`. For a different deployment domain, use that domain in the callback. Use an External audience if visitors outside your organization should sign in.
2. In [Vercel environment variables](https://vercel.com/docs/environment-variables), set `AUTH_GOOGLE_ID` to the OAuth client ID, `AUTH_GOOGLE_SECRET` to the OAuth client secret, and `AUTH_SECRET` to a random secret generated with `openssl rand -base64 32`. Set `AUTH_URL` to the public origin, such as `https://jee-analytics.vercel.app`. Enter secrets directly in Vercel.
3. Redeploy, then open the site and select **Sign in with Google**. Auth.js requests only Google’s basic identity scopes.

For a local OAuth test, use a separate Web OAuth client with callback `http://localhost:3000/api/auth/callback/google`. Add the three values to `.env.local`, set `AUTH_URL=http://localhost:3000`, and run `JEE_BROWSER_STORAGE=1 npm run dev`. Open `http://localhost:3000` so the callback and app use the same hostname. Sign-in is available in browser-storage mode.

## Use the workspace

- **Log mock** shows scores while you type. Preview the analysis or save it to History. The new-mock draft stays in this browser across refreshes. Saving a new mock with Custom targets makes them the defaults for future mocks. Use **Save as default** to set them without saving a mock.
- **Overview** shows accuracy, attempts, the marks ledger, subject targets, and study priorities. Change what-if targets to simulate a goal. Edit the mock in History to save a new target.
- **History** charts score, accuracy, and marks lost. A rolling average appears after three mocks. Open, edit, or delete a saved record, or use the CSV controls.
- Use the **Dark mode** control in navigation to change appearance. The browser remembers the preference.

Correct answers earn 4 marks, incorrect answers lose 1, and skips earn 0. Changing an incorrect answer to a skip recovers 1 mark. Changing it to a correct answer gains 5 marks.

## CSV import and export

Export your history to make a backup or get a header template. Save your import as UTF-8, up to 5 MB.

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
