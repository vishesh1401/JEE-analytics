import Workspace from '../components/workspace.js';
import { listMocks } from '../lib/database.js';
import { usesBrowserStorage } from '../lib/storage-mode.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function Home() {
  if (usesBrowserStorage()) return <Workspace initialMocks={[]} browserStorage />;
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
