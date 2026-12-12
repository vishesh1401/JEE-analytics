import { accountSignInAvailable } from '../../lib/auth.js';
import { cloudStorageConfigured } from '../../lib/cloud-config.js';
import { startGoogleSignIn } from '../account-actions.js';

export const dynamic = 'force-dynamic';

export default function SignInPage() {
  const ready = accountSignInAvailable() && cloudStorageConfigured();

  return (
    <main className="workspace storage-error">
      <h1>Sign in to JEE Analytics</h1>
      <p>Use the same Google account on your phone and PC to access your saved mocks and subject targets.</p>
      {!ready && <p className="notice" role="status">Account sync is waiting for deployment setup. You can still use the guest workspace.</p>}
      <div className="actions">
        {ready && <form action={startGoogleSignIn}>
          <button className="primary">Continue with Google</button>
        </form>}
        <a className="button" href="/">Back to workspace</a>
      </div>
      <footer className="workspace-footer">
        <a href="/privacy">Privacy policy</a>
        <a href="/terms">Terms of service</a>
      </footer>
    </main>
  );
}
