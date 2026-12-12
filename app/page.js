import Workspace from '../components/workspace.js';
import { accountSignInAvailable, auth } from '../lib/auth.js';
import { browserProfile } from '../lib/browser-profile.js';
import { endSession, startGoogleSignIn } from './account-actions.js';
import { listMocks } from '../lib/database.js';
import { usesBrowserStorage } from '../lib/storage-mode.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function Home() {
  if (usesBrowserStorage()) {
    const enabled = accountSignInAvailable();
    const session = enabled ? await auth() : null;
    const signedIn = Boolean(session?.accountKey);
    const profile = browserProfile(session?.accountKey);
    const accountControl = enabled ? (
      <form action={signedIn ? endSession : startGoogleSignIn}>
        <button>{signedIn ? 'Sign out' : 'Sign in with Google'}</button>
      </form>
    ) : null;
    return <Workspace key={profile.historyKey} initialMocks={[]} browserStorage
      accountControl={accountControl} signedIn={signedIn} profile={profile} />;
  }
  try {
    return <Workspace initialMocks={listMocks()} />;
  } catch (error) {
    console.error(error);
    return (
      <main className="workspace storage-error">
        <h1>Could not open mock history</h1>
        <p>Check that the local SQLite database is accessible, then reload this page.</p>
        <a className="button primary" href="/">Reload workspace</a>
      </main>
    );
  }
}
